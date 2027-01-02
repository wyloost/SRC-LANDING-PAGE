import crypto from 'node:crypto';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  FieldValue,
  Timestamp,
  type DocumentSnapshot,
} from 'firebase-admin/firestore';
import {
  firebaseConfig,
  getFirebaseAdminState,
} from '../lib/firebase-admin.js';

dotenv.config();

const SESSION_COOKIE_NAME = 'shak_dev_session';
const SESSION_HEARTBEAT_TTL_MS = 10 * 60 * 1000; // 10 minutes safety net while panel is open
const SESSION_LEAVE_TTL_MS = 60 * 1000; // 1 minute grace window after panel close or pagehide
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 5;
const ALLOWED_CATEGORIES = ['Branding', 'Packaging', 'Logo Design', 'Digital Art'] as const;
const ALLOWED_STATUSES = ['published', 'draft'] as const;
const CLOUDINARY_FOLDER = 'shakdsgn-works';
const VISIBILITY_COLLECTION = 'settings';
const VISIBILITY_DOC_ID = 'visibility';

interface VisibilitySettings {
  services: boolean;
  process: boolean;
  projects: boolean;
  estimatedBudget: boolean;
}

const DEFAULT_VISIBILITY_SETTINGS: VisibilitySettings = {
  services: true,
  process: true,
  projects: true,
  estimatedBudget: true,
};

function resolveSessionSecret(): string {
  const explicit = (process.env.DEV_SESSION_SECRET || '').trim();
  if (explicit) return explicit;

  // Derive a deterministic signing key when running across stateless serverless invocations
  const seedParts = [
    (process.env.DEV_ACCESS_CODE || '').trim(),
    (process.env.CLOUDINARY_API_SECRET || '').trim(),
    (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim(),
    firebaseConfig.projectId,
    firebaseConfig.apiKey,
  ].filter(Boolean);

  if (seedParts.length > 0) {
    return crypto
      .createHmac('sha256', 'shakdsgn-dev-session-key-v1')
      .update(seedParts.join('|'))
      .digest('hex');
  }

  return crypto.randomBytes(32).toString('hex');
}

interface ClaimedSecret {
  salt: string;
  hash: string;
}

let claimedAccessSecret: ClaimedSecret | null = null;
const loginAttempts = new Map<string, number[]>();

interface DevSessionPayload {
  role: 'developer';
  iat: number;
  exp: number;
}

interface ValidatedWorkInput {
  id?: string;
  titleEn: string;
  titleId: string;
  descriptionEn: string;
  descriptionId: string;
  summaryEn: string;
  summaryId: string;
  category: (typeof ALLOWED_CATEGORIES)[number];
  year: string;
  thumbnail: string;
  images: string[];
  deliverables: string[];
  deliverablesId: string[];
  clientPlaceholder: string;
  clientPlaceholderId: string;
  status: (typeof ALLOWED_STATUSES)[number];
  sortOrder: number;
}

interface AdminRequest extends Request {
  devSession?: DevSessionPayload;
}

function getConfiguredAccessCode(): string {
  return (process.env.DEV_ACCESS_CODE || '').trim();
}

function isRunningOnVercel(): boolean {
  return Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
}

function isNeedsSetup(): boolean {
  return !getConfiguredAccessCode() && !claimedAccessSecret;
}

function getCloudinaryConfig(): {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  missingEnvVars: string[];
} {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

  const missingEnvVars: string[] = [];
  if (!cloudName) missingEnvVars.push('CLOUDINARY_CLOUD_NAME');
  if (!apiKey) missingEnvVars.push('CLOUDINARY_API_KEY');
  if (!apiSecret) missingEnvVars.push('CLOUDINARY_API_SECRET');

  return { cloudName, apiKey, apiSecret, missingEnvVars };
}

function timingSafeMatchesEnvCode(input: string, expected: string): boolean {
  const inputHash = crypto.createHash('sha256').update(input, 'utf8').digest();
  const expectedHash = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

function timingSafeMatchesScrypt(input: string, stored: ClaimedSecret): boolean {
  const derived = crypto.scryptSync(input, stored.salt, 64);
  const storedBuf = Buffer.from(stored.hash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signSessionToken(payload: DevSessionPayload): string {
  const secret = resolveSessionSecret();
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: unknown): DevSessionPayload | null {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const secret = resolveSessionSecret();
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as DevSessionPayload;
    if (
      parsed.role !== 'developer' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function buildCookieHeader(value: string, maxAgeMs: number, req: Request): string {
  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
  const maxAgeSeconds = maxAgeMs <= 0 ? 0 : Math.ceil(maxAgeMs / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${value}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    'SameSite=Strict',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0]!.trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function pruneAttempts(ip: string, now: number): number[] {
  if (loginAttempts.size > 5000) {
    for (const [key, timestamps] of loginAttempts.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) loginAttempts.delete(key);
      else loginAttempts.set(key, fresh);
    }
  }
  const existing = loginAttempts.get(ip) || [];
  const recent = existing.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length > 0) {
    loginAttempts.set(ip, recent);
  } else {
    loginAttempts.delete(ip);
  }
  return recent;
}

function requireSameOrigin(req: Request, res: Response, next: NextFunction): void {
  const origin = req.get('origin');
  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '')
    .split(',')[0]!
    .trim();

  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === expectedHost) {
        next();
        return;
      }
    } catch {
      // Invalid Origin header
    }
    res.status(403).json({ error: 'Forbidden: Origin mismatch.' });
    return;
  }

  if (req.get('x-requested-with') === 'XMLHttpRequest') {
    next();
    return;
  }

  res.status(403).json({ error: 'Forbidden: Missing origin validation header.' });
}

function requireDevSession(req: AdminRequest, res: Response, next: NextFunction): void {
  const rawCookie = req.cookies?.[SESSION_COOKIE_NAME];
  const session = verifySessionToken(rawCookie);
  if (!session) {
    if (rawCookie) {
      res.setHeader('Set-Cookie', buildCookieHeader('', 0, req));
    }
    res.status(401).json({
      error: 'Unauthorized: Developer session expired or missing.',
      sessionExpired: Boolean(rawCookie),
    });
    return;
  }
  req.devSession = session;
  next();
}

function sanitizeImageUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1200) return null;
  if (trimmed.startsWith('/images/')) {
    if (trimmed.includes('..') || trimmed.includes('\\')) return null;
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeCategory(raw: unknown): (typeof ALLOWED_CATEGORIES)[number] | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed === 'Logo') return 'Logo Design';
  if ((ALLOWED_CATEGORIES as readonly string[]).includes(trimmed)) {
    return trimmed as (typeof ALLOWED_CATEGORIES)[number];
  }
  return null;
}

function validateWorkPayload(body: Record<string, unknown>, requireId = false): {
  data?: ValidatedWorkInput;
  error?: string;
} {
  let id: string | undefined;
  if (typeof body.id === 'string' && body.id.trim()) {
    const candidateId = body.id.trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(candidateId)) {
      return { error: 'Invalid work ID format.' };
    }
    id = candidateId;
  } else if (requireId) {
    return { error: 'Missing work ID.' };
  }

  const titleEn = typeof body.titleEn === 'string' ? body.titleEn.trim() : '';
  if (!titleEn || titleEn.length > 140) {
    return { error: 'English title is required (max 140 characters).' };
  }

  const titleId = typeof body.titleId === 'string' ? body.titleId.trim() : '';
  if (titleId.length > 140) {
    return { error: 'Indonesian title must be 140 characters or fewer.' };
  }

  const descriptionEn = typeof body.descriptionEn === 'string' ? body.descriptionEn.trim() : '';
  if (!descriptionEn || descriptionEn.length > 4000) {
    return { error: 'English description is required (max 4000 characters).' };
  }

  const descriptionId = typeof body.descriptionId === 'string' ? body.descriptionId.trim() : '';
  if (descriptionId.length > 4000) {
    return { error: 'Indonesian description must be 4000 characters or fewer.' };
  }

  const rawSummaryEn = typeof body.summaryEn === 'string' ? body.summaryEn.trim() : '';
  const summaryEn = (rawSummaryEn || descriptionEn).slice(0, 500);
  const rawSummaryId = typeof body.summaryId === 'string' ? body.summaryId.trim() : '';
  const summaryId = (rawSummaryId || descriptionId).slice(0, 500);

  const category = normalizeCategory(body.category);
  if (!category) {
    return { error: 'Invalid category.' };
  }

  const year = typeof body.year === 'string' ? body.year.trim() : '';
  if (!/^\d{4}$/.test(year)) {
    return { error: 'Year must be a 4-digit year (e.g. 2026).' };
  }

  const thumbnail = sanitizeImageUrl(body.thumbnail);
  if (!thumbnail) {
    return { error: 'A valid HTTPS or bundled thumbnail image is required.' };
  }

  const rawImages = Array.isArray(body.images) ? body.images : [];
  if (rawImages.length > 12) {
    return { error: 'Maximum 12 full-width portfolio images allowed.' };
  }
  const images: string[] = [];
  for (const item of rawImages) {
    const clean = sanitizeImageUrl(item);
    if (!clean) {
      return { error: 'All portfolio gallery image URLs must be valid HTTPS or bundled URLs.' };
    }
    images.push(clean);
  }

  const cleanStringArray = (val: unknown, maxItems: number): string[] => {
    if (!Array.isArray(val)) return [];
    return val
      .filter((x): x is string => typeof x === 'string')
      .map((x) => x.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, maxItems);
  };

  const deliverables = cleanStringArray(body.deliverables, 10);
  const deliverablesId = cleanStringArray(body.deliverablesId, 10);
  const clientPlaceholder =
    typeof body.clientPlaceholder === 'string'
      ? body.clientPlaceholder.trim().slice(0, 120)
      : '';
  const clientPlaceholderId =
    typeof body.clientPlaceholderId === 'string'
      ? body.clientPlaceholderId.trim().slice(0, 120)
      : '';

  const statusRaw = typeof body.status === 'string' ? body.status.trim() : 'published';
  if (!(ALLOWED_STATUSES as readonly string[]).includes(statusRaw)) {
    return { error: 'Invalid publish status.' };
  }
  const status = statusRaw as (typeof ALLOWED_STATUSES)[number];

  const sortOrderNum =
    typeof body.sortOrder === 'number' && Number.isInteger(body.sortOrder)
      ? body.sortOrder
      : 0;
  const sortOrder = Math.max(0, Math.min(100000, sortOrderNum));

  return {
    data: {
      id,
      titleEn,
      titleId,
      descriptionEn,
      descriptionId,
      summaryEn,
      summaryId,
      category,
      year,
      thumbnail,
      images,
      deliverables,
      deliverablesId,
      clientPlaceholder,
      clientPlaceholderId,
      status,
      sortOrder,
    },
  };
}

function workInputToFirestoreDoc(work: ValidatedWorkInput): Record<string, unknown> {
  return {
    titleEn: work.titleEn,
    titleId: work.titleId,
    descriptionEn: work.descriptionEn,
    descriptionId: work.descriptionId,
    summaryEn: work.summaryEn,
    summaryId: work.summaryId,
    category: work.category,
    year: work.year,
    thumbnail: work.thumbnail,
    images: work.images,
    deliverables: work.deliverables,
    deliverablesId: work.deliverablesId,
    clientPlaceholder: work.clientPlaceholder,
    clientPlaceholderId: work.clientPlaceholderId,
    status: work.status,
    sortOrder: work.sortOrder,
  };
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return typeof val === 'string' ? val : '';
}

function snapshotToManagedWork(doc: DocumentSnapshot): Record<string, unknown> {
  const data = doc.data() || {};
  const str = (key: string): string => (typeof data[key] === 'string' ? (data[key] as string) : '');
  const strArr = (key: string): string[] =>
    Array.isArray(data[key])
      ? (data[key] as unknown[]).filter((v): v is string => typeof v === 'string')
      : [];
  const rawSort = data.sortOrder;
  const sortOrder =
    typeof rawSort === 'number' && Number.isFinite(rawSort) ? Math.trunc(rawSort) : 0;

  return {
    id: doc.id,
    titleEn: str('titleEn'),
    titleId: str('titleId'),
    descriptionEn: str('descriptionEn'),
    descriptionId: str('descriptionId'),
    summaryEn: str('summaryEn'),
    summaryId: str('summaryId'),
    category: normalizeCategory(data.category) || 'Branding',
    year: str('year') || '2026',
    thumbnail: str('thumbnail'),
    images: strArr('images'),
    deliverables: strArr('deliverables'),
    deliverablesId: strArr('deliverablesId'),
    clientPlaceholder: str('clientPlaceholder'),
    clientPlaceholderId: str('clientPlaceholderId'),
    status: str('status') === 'draft' ? 'draft' : 'published',
    sortOrder,
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

// Public read fallback when FIREBASE_SERVICE_ACCOUNT is not configured yet
function decodeRestWork(doc: {
  name: string;
  fields?: Record<string, Record<string, unknown>>;
}): Record<string, unknown> {
  const f = doc.fields || {};
  const str = (key: string): string =>
    typeof f[key]?.stringValue === 'string' ? (f[key].stringValue as string) : '';
  const strArr = (key: string): string[] => {
    const arr = (f[key]?.arrayValue as { values?: Array<{ stringValue?: string }> } | undefined)
      ?.values;
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => item.stringValue)
      .filter((v): v is string => typeof v === 'string');
  };
  const intVal = (key: string): number => {
    const raw = f[key]?.integerValue;
    if (typeof raw === 'string' || typeof raw === 'number') {
      const parsed = Number.parseInt(String(raw), 10);
      return Number.isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  };
  const docId = doc.name.split('/').pop() || '';
  return {
    id: docId,
    titleEn: str('titleEn'),
    titleId: str('titleId'),
    descriptionEn: str('descriptionEn'),
    descriptionId: str('descriptionId'),
    summaryEn: str('summaryEn'),
    summaryId: str('summaryId'),
    category: normalizeCategory(str('category')) || 'Branding',
    year: str('year') || '2026',
    thumbnail: str('thumbnail'),
    images: strArr('images'),
    deliverables: strArr('deliverables'),
    deliverablesId: strArr('deliverablesId'),
    clientPlaceholder: str('clientPlaceholder'),
    clientPlaceholderId: str('clientPlaceholderId'),
    status: str('status') === 'draft' ? 'draft' : 'published',
    sortOrder: intVal('sortOrder'),
    createdAt: typeof f.createdAt?.timestampValue === 'string' ? f.createdAt.timestampValue : '',
    updatedAt: typeof f.updatedAt?.timestampValue === 'string' ? f.updatedAt.timestampValue : '',
  };
}

async function fetchPublishedWorksViaRest(): Promise<Array<Record<string, unknown>>> {
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${encodeURIComponent(dbId)}/documents`;
  const resp = await fetch(`${baseUrl}:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'works' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'status' },
            op: 'EQUAL',
            value: { stringValue: 'published' },
          },
        },
        limit: 100,
      },
    }),
  });

  if (!resp.ok) {
    const errBody = await resp.text();
    throw new Error(`Firestore REST runQuery failed (${resp.status}): ${errBody}`);
  }

  const results = (await resp.json()) as Array<{
    document?: { name: string; fields?: Record<string, Record<string, unknown>> };
  }>;

  return results
    .map((row) => (row.document ? decodeRestWork(row.document) : null))
    .filter((w): w is Record<string, unknown> => w !== null && w.status === 'published')
    .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
}

function normalizeVisibilityDoc(raw: Record<string, unknown> | undefined): VisibilitySettings {
  if (!raw) return { ...DEFAULT_VISIBILITY_SETTINGS };
  return {
    services: typeof raw.services === 'boolean' ? raw.services : true,
    process: typeof raw.process === 'boolean' ? raw.process : true,
    projects: typeof raw.projects === 'boolean' ? raw.projects : true,
    estimatedBudget: typeof raw.estimatedBudget === 'boolean' ? raw.estimatedBudget : true,
  };
}

function validateVisibilityPayload(body: unknown): {
  data?: VisibilitySettings;
  error?: string;
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid visibility settings payload.' };
  }
  const obj = body as Record<string, unknown>;
  const allowedKeys = new Set(['services', 'process', 'projects', 'estimatedBudget']);
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      return { error: `Unknown visibility setting field: ${key}.` };
    }
  }
  if (
    typeof obj.services !== 'boolean' ||
    typeof obj.process !== 'boolean' ||
    typeof obj.projects !== 'boolean' ||
    typeof obj.estimatedBudget !== 'boolean'
  ) {
    return {
      error: 'Visibility fields (services, process, projects, estimatedBudget) must all be booleans.',
    };
  }
  return {
    data: {
      services: obj.services,
      process: obj.process,
      projects: obj.projects,
      estimatedBudget: obj.estimatedBudget,
    },
  };
}

async function fetchVisibilityViaRest(): Promise<VisibilitySettings> {
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const docUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${encodeURIComponent(dbId)}/documents/${VISIBILITY_COLLECTION}/${VISIBILITY_DOC_ID}`;
  const resp = await fetch(docUrl, { method: 'GET' });
  if (resp.status === 404) {
    return { ...DEFAULT_VISIBILITY_SETTINGS };
  }
  if (!resp.ok) {
    const errBody = await resp.text();
    throw new Error(`Firestore REST get visibility failed (${resp.status}): ${errBody}`);
  }
  const doc = (await resp.json()) as {
    fields?: Record<string, { booleanValue?: boolean }>;
  };
  const f = doc.fields || {};
  return {
    services: typeof f.services?.booleanValue === 'boolean' ? f.services.booleanValue : true,
    process: typeof f.process?.booleanValue === 'boolean' ? f.process.booleanValue : true,
    projects: typeof f.projects?.booleanValue === 'boolean' ? f.projects.booleanValue : true,
    estimatedBudget:
      typeof f.estimatedBudget?.booleanValue === 'boolean' ? f.estimatedBudget.booleanValue : true,
  };
}

function formatFirestoreAdminError(
  error: unknown,
  fallbackMessage: string
): { status: number; message: string } {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code?: unknown }).code
      : undefined;
  const rawMessage = error instanceof Error ? error.message : String(error);

  if (code === 7 || code === 'permission-denied' || /PERMISSION_DENIED/i.test(rawMessage)) {
    return {
      status: 403,
      message: `Firestore permission denied for FIREBASE_SERVICE_ACCOUNT. Grant Cloud Datastore User (roles/datastore.user) in Google Cloud IAM for project "${firebaseConfig.projectId}".`,
    };
  }

  if (
    code === 16 ||
    code === 'unauthenticated' ||
    /UNAUTHENTICATED|invalid_grant|DECODER routines|PEM/i.test(rawMessage)
  ) {
    return {
      status: 502,
      message:
        'FIREBASE_SERVICE_ACCOUNT credentials were rejected by Google Auth. Verify or regenerate the JSON key in Firebase Console -> Service Accounts.',
    };
  }

  if (code === 5 || /NOT_FOUND/i.test(rawMessage)) {
    return {
      status: 502,
      message: `Firestore database "${firebaseConfig.firestoreDatabaseId || '(default)'}" or target document was not found in project "${firebaseConfig.projectId}".`,
    };
  }

  if (code === 6 || /ALREADY_EXISTS/i.test(rawMessage)) {
    return {
      status: 409,
      message: 'A portfolio work with this ID already exists.',
    };
  }

  const concise = rawMessage.replace(/\s+/g, ' ').trim().slice(0, 180);
  return {
    status: 500,
    message: concise ? `${fallbackMessage} (${concise})` : fallbackMessage,
  };
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Session inspection (read-only; never reveals secret values)
  app.get('/api/dev/session', (req, res) => {
    const rawCookie = req.cookies?.[SESSION_COOKIE_NAME];
    const session = verifySessionToken(rawCookie);
    if (rawCookie && !session) {
      res.setHeader('Set-Cookie', buildCookieHeader('', 0, req));
    }
    const cloudinary = getCloudinaryConfig();
    const { adminDb, error: firestoreError } = getFirebaseAdminState();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      authenticated: Boolean(session),
      expiresAt: session?.exp ?? null,
      needsSetup: isNeedsSetup(),
      isVercel: isRunningOnVercel(),
      cloudinaryEnabled: cloudinary.missingEnvVars.length === 0,
      missingCloudinaryEnv: cloudinary.missingEnvVars,
      firestoreEnabled: Boolean(adminDb),
      firestoreError,
    });
  });

  // One-time first-run setup when DEV_ACCESS_CODE env var is not configured
  app.post('/api/dev/setup', requireSameOrigin, (req, res) => {
    if (!isNeedsSetup()) {
      res.status(403).json({
        error: 'Developer secret code is already configured.',
      });
      return;
    }
    if (isRunningOnVercel()) {
      res.status(503).json({
        error:
          'DEV_ACCESS_CODE is missing in Vercel environment variables. Add DEV_ACCESS_CODE in Vercel Project Settings and redeploy.',
      });
      return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (code.length < 6 || code.length > 128) {
      res.status(400).json({
        error: 'Secret code must be between 6 and 128 characters.',
      });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(code, salt, 64).toString('hex');
    claimedAccessSecret = { salt, hash };

    const now = Date.now();
    const payload: DevSessionPayload = {
      role: 'developer',
      iat: now,
      exp: now + SESSION_HEARTBEAT_TTL_MS,
    };
    const token = signSessionToken(payload);
    res.setHeader('Set-Cookie', buildCookieHeader(token, SESSION_HEARTBEAT_TTL_MS, req));
    res.json({ authenticated: true, expiresAt: payload.exp });
  });

  // Verify secret code on server with 5 attempts / 15 min rate limit
  app.post('/api/dev/login', requireSameOrigin, (req, res) => {
    const ip = getClientIp(req);
    const now = Date.now();
    const recentFailures = pruneAttempts(ip, now);

    if (recentFailures.length >= MAX_LOGIN_ATTEMPTS) {
      const oldestFailure = recentFailures[0]!;
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldestFailure)) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: 'Too many failed attempts. Please wait 15 minutes before trying again.',
        retryAfterSeconds,
        remainingAttempts: 0,
      });
      return;
    }

    if (isNeedsSetup()) {
      res.status(isRunningOnVercel() ? 503 : 409).json({
        error: isRunningOnVercel()
          ? 'DEV_ACCESS_CODE is not set in Vercel environment variables.'
          : 'First-time Developer secret code has not been set up yet.',
        needsSetup: !isRunningOnVercel(),
      });
      return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const envCode = getConfiguredAccessCode();
    let valid = false;
    if (code.length > 0 && code.length <= 128) {
      if (envCode) {
        valid = timingSafeMatchesEnvCode(code, envCode);
      } else if (claimedAccessSecret) {
        valid = timingSafeMatchesScrypt(code, claimedAccessSecret);
      }
    }

    if (!valid) {
      const updated = [...recentFailures, now];
      loginAttempts.set(ip, updated);
      const remaining = Math.max(0, MAX_LOGIN_ATTEMPTS - updated.length);
      res.status(401).json({
        error:
          remaining > 0
            ? `Incorrect secret code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Too many failed attempts. Locked for 15 minutes.',
        remainingAttempts: remaining,
      });
      return;
    }

    loginAttempts.delete(ip);
    const payload: DevSessionPayload = {
      role: 'developer',
      iat: now,
      exp: now + SESSION_HEARTBEAT_TTL_MS,
    };
    const token = signSessionToken(payload);
    res.setHeader('Set-Cookie', buildCookieHeader(token, SESSION_HEARTBEAT_TTL_MS, req));
    res.json({ authenticated: true, expiresAt: payload.exp });
  });

  app.post('/api/dev/logout', requireSameOrigin, (req, res) => {
    res.setHeader('Set-Cookie', buildCookieHeader('', 0, req));
    res.json({ authenticated: false });
  });

  // Renew an active (non-expired) httpOnly developer session to now + 10 min while panel is open
  app.post('/api/dev/heartbeat', requireSameOrigin, requireDevSession, (req, res) => {
    const now = Date.now();
    const payload: DevSessionPayload = {
      role: 'developer',
      iat: now,
      exp: now + SESSION_HEARTBEAT_TTL_MS,
    };
    const token = signSessionToken(payload);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Set-Cookie', buildCookieHeader(token, SESSION_HEARTBEAT_TTL_MS, req));
    res.json({ authenticated: true, expiresAt: payload.exp });
  });

  // Shorten an active (non-expired) session to now + 60s when panel closes or pagehide fires
  app.post('/api/dev/leave', requireSameOrigin, requireDevSession, (req: AdminRequest, res) => {
    const now = Date.now();
    const existingExp = req.devSession!.exp;
    const leaveExp = Math.min(existingExp, now + SESSION_LEAVE_TTL_MS);
    const remainingMs = Math.max(0, leaveExp - now);
    const payload: DevSessionPayload = {
      role: 'developer',
      iat: now,
      exp: leaveExp,
    };
    const token = signSessionToken(payload);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Set-Cookie', buildCookieHeader(token, remainingMs, req));
    res.json({ authenticated: remainingMs > 0, expiresAt: leaveExp });
  });

  // Server-signed Cloudinary direct upload parameters (valid httpOnly developer session required)
  app.post('/api/upload/signature', requireSameOrigin, requireDevSession, (req, res) => {
    const cloudinary = getCloudinaryConfig();
    if (cloudinary.missingEnvVars.length > 0) {
      res.status(503).json({
        error: `Cloudinary upload is not configured. Missing server env variable(s): ${cloudinary.missingEnvVars.join(', ')}.`,
        missingCloudinaryEnv: cloudinary.missingEnvVars,
      });
      return;
    }

    // Renew session on every upload signature request so multi-file uploads never expire mid-queue
    const now = Date.now();
    const renewedPayload: DevSessionPayload = {
      role: 'developer',
      iat: now,
      exp: now + SESSION_HEARTBEAT_TTL_MS,
    };
    res.setHeader(
      'Set-Cookie',
      buildCookieHeader(signSessionToken(renewedPayload), SESSION_HEARTBEAT_TTL_MS, req)
    );

    const purpose = req.body?.purpose === 'thumbnail' ? 'thumbnail' : 'gallery';
    const timestamp = Math.floor(now / 1000);
    const folder = CLOUDINARY_FOLDER;
    const format = 'webp';
    const transformation =
      purpose === 'thumbnail'
        ? 'c_limit,w_960,q_auto:good'
        : 'c_limit,w_1800,q_auto:good';

    const paramsToSign: Record<string, string | number> = {
      folder,
      format,
      timestamp,
      transformation,
    };
    const stringToSign =
      Object.keys(paramsToSign)
        .sort()
        .map((key) => `${key}=${paramsToSign[key]}`)
        .join('&') + cloudinary.apiSecret;

    const signature = crypto
      .createHash('sha1')
      .update(stringToSign)
      .digest('hex');

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      cloudName: cloudinary.cloudName,
      apiKey: cloudinary.apiKey,
      timestamp,
      folder,
      format,
      transformation,
      signature,
      expiresAt: renewedPayload.exp,
    });
  });

  // Read works: httpOnly developer session gets published + drafts; visitors get published only
  app.get('/api/works', async (req, res) => {
    const session = verifySessionToken(req.cookies?.[SESSION_COOKIE_NAME]);
    const isAdmin = Boolean(session);
    const { adminDb, error: firestoreError } = getFirebaseAdminState();

    try {
      res.setHeader('Cache-Control', 'no-store');

      if (!adminDb) {
        if (isAdmin) {
          res.status(503).json({
            error: firestoreError || 'FIREBASE_SERVICE_ACCOUNT is not configured.',
          });
          return;
        }
        const publicWorks = await fetchPublishedWorksViaRest();
        res.json({ works: publicWorks, adminView: false });
        return;
      }

      if (isAdmin) {
        const snapshot = await adminDb.collection('works').limit(100).get();
        const works = snapshot.docs
          .map(snapshotToManagedWork)
          .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
        res.json({ works, adminView: true });
        return;
      }

      const snapshot = await adminDb
        .collection('works')
        .where('status', '==', 'published')
        .limit(100)
        .get();
      const works = snapshot.docs
        .map(snapshotToManagedWork)
        .filter((w) => w.status === 'published')
        .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
      res.json({ works, adminView: false });
    } catch (error) {
      console.error('Failed to fetch works:', error);
      const formatted = formatFirestoreAdminError(
        error,
        'Unable to load portfolio works from database.'
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Server-checked Create Work (firebase-admin + httpOnly session)
  app.post('/api/works', requireSameOrigin, requireDevSession, async (req, res) => {
    const { adminDb, error: firestoreError } = getFirebaseAdminState();
    if (!adminDb) {
      res.status(503).json({
        error: firestoreError || 'FIREBASE_SERVICE_ACCOUNT is not configured.',
      });
      return;
    }

    const validated = validateWorkPayload(req.body || {}, false);
    if (!validated.data) {
      res.status(400).json({ error: validated.error || 'Invalid portfolio work payload.' });
      return;
    }
    const work = validated.data;
    const docId =
      work.id ||
      `${work.titleEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'work'}-${crypto.randomBytes(3).toString('hex')}`;

    try {
      const docRef = adminDb.collection('works').doc(docId);
      await docRef.create({
        ...workInputToFirestoreDoc(work),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      const createdSnap = await docRef.get();
      res.status(201).json({
        work: createdSnap.exists
          ? snapshotToManagedWork(createdSnap)
          : { ...workInputToFirestoreDoc(work), id: docId },
      });
    } catch (error) {
      console.error('Create work error:', error);
      const formatted = formatFirestoreAdminError(error, 'Failed to create portfolio work.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Server-checked Reorder Works (placed before /:id)
  app.patch('/api/works/reorder', requireSameOrigin, requireDevSession, async (req, res) => {
    const { adminDb, error: firestoreError } = getFirebaseAdminState();
    if (!adminDb) {
      res.status(503).json({
        error: firestoreError || 'FIREBASE_SERVICE_ACCOUNT is not configured.',
      });
      return;
    }

    const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : null;
    if (
      !orderedIds ||
      orderedIds.length === 0 ||
      orderedIds.length > 100 ||
      new Set(orderedIds).size !== orderedIds.length ||
      !orderedIds.every(
        (id: unknown) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id)
      )
    ) {
      res.status(400).json({ error: 'Invalid orderedIds list.' });
      return;
    }

    try {
      const batch = adminDb.batch();
      orderedIds.forEach((id: string, index: number) => {
        const docRef = adminDb.collection('works').doc(id);
        batch.update(docRef, {
          sortOrder: index,
          updatedAt: FieldValue.serverTimestamp(),
        });
      });
      await batch.commit();
      res.json({ ok: true });
    } catch (error) {
      console.error('Reorder works error:', error);
      const formatted = formatFirestoreAdminError(error, 'Failed to save new order.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Server-checked Update Work (firebase-admin + httpOnly session)
  app.put('/api/works/:id', requireSameOrigin, requireDevSession, async (req, res) => {
    const { adminDb, error: firestoreError } = getFirebaseAdminState();
    if (!adminDb) {
      res.status(503).json({
        error: firestoreError || 'FIREBASE_SERVICE_ACCOUNT is not configured.',
      });
      return;
    }

    const workId = req.params.id;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(workId)) {
      res.status(400).json({ error: 'Invalid work ID.' });
      return;
    }

    const validated = validateWorkPayload({ ...req.body, id: workId }, true);
    if (!validated.data) {
      res.status(400).json({ error: validated.error || 'Invalid portfolio work payload.' });
      return;
    }

    try {
      const docRef = adminDb.collection('works').doc(workId);
      const existingSnap = await docRef.get();
      if (!existingSnap.exists) {
        res.status(404).json({ error: 'Portfolio work not found.' });
        return;
      }

      await docRef.update({
        ...workInputToFirestoreDoc(validated.data),
        updatedAt: FieldValue.serverTimestamp(),
      });
      const updatedSnap = await docRef.get();
      res.json({
        work: updatedSnap.exists
          ? snapshotToManagedWork(updatedSnap)
          : { ...workInputToFirestoreDoc(validated.data), id: workId },
      });
    } catch (error) {
      console.error('Update work error:', error);
      const formatted = formatFirestoreAdminError(error, 'Failed to update portfolio work.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Server-checked Delete Work (firebase-admin + httpOnly session)
  app.delete('/api/works/:id', requireSameOrigin, requireDevSession, async (req, res) => {
    const { adminDb, error: firestoreError } = getFirebaseAdminState();
    if (!adminDb) {
      res.status(503).json({
        error: firestoreError || 'FIREBASE_SERVICE_ACCOUNT is not configured.',
      });
      return;
    }

    const workId = req.params.id;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(workId)) {
      res.status(400).json({ error: 'Invalid work ID.' });
      return;
    }

    try {
      const docRef = adminDb.collection('works').doc(workId);
      const existingSnap = await docRef.get();
      if (!existingSnap.exists) {
        res.status(404).json({ error: 'Portfolio work not found.' });
        return;
      }
      await docRef.delete();
      res.json({ deletedId: workId });
    } catch (error) {
      console.error('Delete work error:', error);
      const formatted = formatFirestoreAdminError(error, 'Failed to delete portfolio work.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Read global section & form visibility settings (public read-only, defaults all true)
  app.get('/api/settings/visibility', async (_req, res) => {
    const { adminDb } = getFirebaseAdminState();
    try {
      res.setHeader('Cache-Control', 'no-store');
      if (!adminDb) {
        const visibility = await fetchVisibilityViaRest();
        res.json({ visibility });
        return;
      }
      const snap = await adminDb
        .collection(VISIBILITY_COLLECTION)
        .doc(VISIBILITY_DOC_ID)
        .get();
      const visibility = snap.exists
        ? normalizeVisibilityDoc(snap.data())
        : { ...DEFAULT_VISIBILITY_SETTINGS };
      res.json({ visibility });
    } catch (error) {
      console.error('Failed to fetch visibility settings:', error);
      const formatted = formatFirestoreAdminError(
        error,
        'Unable to load visibility settings from database.'
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Update global section & form visibility settings (firebase-admin + httpOnly developer session)
  app.put('/api/settings/visibility', requireSameOrigin, requireDevSession, async (req, res) => {
    const { adminDb, error: firestoreError } = getFirebaseAdminState();
    if (!adminDb) {
      res.status(503).json({
        error: firestoreError || 'FIREBASE_SERVICE_ACCOUNT is not configured.',
      });
      return;
    }

    const validated = validateVisibilityPayload(req.body);
    if (!validated.data) {
      res.status(400).json({ error: validated.error || 'Invalid visibility settings payload.' });
      return;
    }

    try {
      const docRef = adminDb.collection(VISIBILITY_COLLECTION).doc(VISIBILITY_DOC_ID);
      await docRef.set(
        {
          services: validated.data.services,
          process: validated.data.process,
          projects: validated.data.projects,
          estimatedBudget: validated.data.estimatedBudget,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      const updatedSnap = await docRef.get();
      const visibility = updatedSnap.exists
        ? normalizeVisibilityDoc(updatedSnap.data())
        : validated.data;
      res.setHeader('Cache-Control', 'no-store');
      res.json({ visibility });
    } catch (error) {
      console.error('Update visibility settings error:', error);
      const formatted = formatFirestoreAdminError(
        error,
        'Failed to save visibility settings.'
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Return clean 404 JSON for unmatched API routes
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
