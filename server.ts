import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { createServer as createViteServer } from 'vite';
import { adminAuth, firebaseConfig } from './src/lib/firebase-admin.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'shak_dev_session';
const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 5;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_CATEGORIES = ['Branding', 'Packaging', 'Logo Design', 'Digital Art'] as const;
const ALLOWED_STATUSES = ['published', 'draft'] as const;
const ADMIN_EMAIL = 'wyloostudio@gmail.com';
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const SESSION_SECRET =
  (process.env.DEV_SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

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
  firebaseUid?: string;
  firebaseIdToken?: string;
}

function getConfiguredAccessCode(): string {
  return (process.env.DEV_ACCESS_CODE || '').trim();
}

function isNeedsSetup(): boolean {
  return !getConfiguredAccessCode() && !claimedAccessSecret;
}

function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );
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
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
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

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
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
  const isHttps =
    req.secure ||
    req.get('x-forwarded-proto') === 'https' ||
    !['localhost', '127.0.0.1'].includes(req.hostname);
  const maxAgeSeconds = Math.max(0, Math.floor(maxAgeMs / 1000));
  const parts = [
    `${SESSION_COOKIE_NAME}=${value}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0]!.trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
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
  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0]!.trim();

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
    res.status(403).json({ error: 'Forbidden: Origin mismatch' });
    return;
  }

  if (req.get('x-requested-with') === 'XMLHttpRequest') {
    next();
    return;
  }

  res.status(403).json({ error: 'Forbidden: Missing origin validation header' });
}

function requireDevSession(req: AdminRequest, res: Response, next: NextFunction): void {
  const rawCookie = req.cookies?.[SESSION_COOKIE_NAME];
  const session = verifySessionToken(rawCookie);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized: Developer session expired or missing.' });
    return;
  }
  req.devSession = session;
  next();
}

async function requireFirebaseAdmin(
  req: AdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing database authorization token.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty database authorization token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (decoded.email !== ADMIN_EMAIL || decoded.email_verified !== true) {
      res.status(403).json({ error: 'Forbidden: Admin email verification required.' });
      return;
    }
    req.firebaseUid = decoded.uid;
    req.firebaseIdToken = token;
    next();
  } catch (error) {
    console.error('Failed to verify Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired authorization token.' });
  }
}

function detectImageType(buffer: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function sanitizeImageUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1200) return null;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/images/')) {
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
    return { error: 'A valid thumbnail image is required.' };
  }

  const rawImages = Array.isArray(body.images) ? body.images : [];
  if (rawImages.length > 12) {
    return { error: 'Maximum 12 full-width portfolio images allowed.' };
  }
  const images: string[] = [];
  for (const item of rawImages) {
    const clean = sanitizeImageUrl(item);
    if (!clean) {
      return { error: 'All portfolio gallery image URLs must be valid.' };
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

function getFirestoreDocRoot(): string {
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  return `projects/${firebaseConfig.projectId}/databases/${dbId}/documents`;
}

function getFirestoreBaseUrl(): string {
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${encodeURIComponent(dbId)}/documents`;
}

type FirestoreFieldValue =
  | { stringValue: string }
  | { integerValue: string }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreFieldValue[] } };

function toFirestoreFields(
  work: ValidatedWorkInput,
  ownerId?: string
): Record<string, FirestoreFieldValue> {
  const toArrayVal = (items: string[]): FirestoreFieldValue => ({
    arrayValue: items.length
      ? { values: items.map((s) => ({ stringValue: s })) }
      : {},
  });

  const fields: Record<string, FirestoreFieldValue> = {
    titleEn: { stringValue: work.titleEn },
    titleId: { stringValue: work.titleId },
    descriptionEn: { stringValue: work.descriptionEn },
    descriptionId: { stringValue: work.descriptionId },
    summaryEn: { stringValue: work.summaryEn },
    summaryId: { stringValue: work.summaryId },
    category: { stringValue: work.category },
    year: { stringValue: work.year },
    thumbnail: { stringValue: work.thumbnail },
    images: toArrayVal(work.images),
    deliverables: toArrayVal(work.deliverables),
    deliverablesId: toArrayVal(work.deliverablesId),
    clientPlaceholder: { stringValue: work.clientPlaceholder },
    clientPlaceholderId: { stringValue: work.clientPlaceholderId },
    status: { stringValue: work.status },
    sortOrder: { integerValue: String(work.sortOrder) },
  };
  if (ownerId) {
    fields.ownerId = { stringValue: ownerId };
  }
  return fields;
}

async function commitFirestoreWrites(
  idToken: string,
  writes: Array<Record<string, unknown>>
): Promise<globalThis.Response> {
  const baseUrl = getFirestoreBaseUrl();
  return fetch(`${baseUrl}:commit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ writes }),
  });
}

function decodeFirestoreWork(doc: {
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
    category: str('category') || 'Branding',
    year: str('year') || '2026',
    thumbnail: str('thumbnail'),
    images: strArr('images'),
    deliverables: strArr('deliverables'),
    deliverablesId: strArr('deliverablesId'),
    clientPlaceholder: str('clientPlaceholder'),
    clientPlaceholderId: str('clientPlaceholderId'),
    status: str('status') === 'draft' ? 'draft' : 'published',
    sortOrder: intVal('sortOrder'),
    ownerId: str('ownerId'),
    createdAt: typeof f.createdAt?.timestampValue === 'string' ? f.createdAt.timestampValue : '',
    updatedAt: typeof f.updatedAt?.timestampValue === 'string' ? f.updatedAt.timestampValue : '',
  };
}

async function uploadToCloudinary(webpBuffer: Buffer): Promise<{
  url: string;
  width: number;
  height: number;
}> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY!.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET!.trim();
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'shakdsgn-works';
  const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  const formData = new FormData();
  const blob = new Blob([new Uint8Array(webpBuffer)], { type: 'image/webp' });
  formData.append('file', blob, `${crypto.randomUUID()}.webp`);
  formData.append('api_key', apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('folder', folder);
  formData.append('signature', signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: 'POST', body: formData }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Cloudinary upload failed (${response.status}): ${errText}`);
  }

  const json = (await response.json()) as {
    secure_url: string;
    width: number;
    height: number;
  };
  return {
    url: json.secure_url,
    width: json.width,
    height: json.height,
  };
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (
      file.mimetype === 'image/jpeg' ||
      file.mimetype === 'image/png' ||
      file.mimetype === 'image/webp'
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP images are allowed.'));
    }
  },
});

async function startServer() {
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

  // Serve locally uploaded WebP files cleanly with path confinement
  app.get('/uploads/:filename', async (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-f0-9-]{36}\.webp$/i.test(filename)) {
      res.status(404).end();
      return;
    }
    const resolvedPath = path.resolve(UPLOAD_DIR, filename);
    if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(403).end();
      return;
    }
    try {
      await fs.access(resolvedPath);
      res.setHeader('Content-Type', 'image/webp');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(resolvedPath);
    } catch {
      res.status(404).end();
    }
  });

  // Session inspection (read-only)
  app.get('/api/dev/session', (req, res) => {
    const session = verifySessionToken(req.cookies?.[SESSION_COOKIE_NAME]);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      authenticated: Boolean(session),
      expiresAt: session?.exp ?? null,
      needsSetup: isNeedsSetup(),
      cloudinaryEnabled: isCloudinaryConfigured(),
    });
  });

  // One-time first-run setup when DEV_ACCESS_CODE env var is not configured yet
  app.post('/api/dev/setup', requireSameOrigin, (req, res) => {
    if (!isNeedsSetup()) {
      res.status(403).json({
        error: 'Developer secret code is already configured.',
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
      exp: now + SESSION_TTL_MS,
    };
    const token = signSessionToken(payload);
    res.setHeader('Set-Cookie', buildCookieHeader(token, SESSION_TTL_MS, req));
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
      res.status(409).json({
        error: 'First-time Developer secret code has not been set up yet.',
        needsSetup: true,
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
      exp: now + SESSION_TTL_MS,
    };
    const token = signSessionToken(payload);
    res.setHeader('Set-Cookie', buildCookieHeader(token, SESSION_TTL_MS, req));
    res.json({ authenticated: true, expiresAt: payload.exp });
  });

  app.post('/api/dev/logout', requireSameOrigin, (req, res) => {
    res.setHeader('Set-Cookie', buildCookieHeader('', 0, req));
    res.json({ authenticated: false });
  });

  // Protected drag-and-drop image upload -> auto-compressed to WebP on server
  app.post(
    '/api/upload',
    requireSameOrigin,
    requireDevSession,
    (req, res, next) => {
      uploadMiddleware.single('file')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({ error: 'File exceeds the 10 MB maximum limit.' });
            return;
          }
          res.status(400).json({ error: err.message });
          return;
        }
        if (err instanceof Error) {
          res.status(400).json({ error: err.message });
          return;
        }
        next();
      });
    },
    async (req: AdminRequest, res) => {
      if (!req.file || !req.file.buffer) {
        res.status(400).json({ error: 'No image file provided.' });
        return;
      }

      const detected = detectImageType(req.file.buffer);
      if (!detected) {
        res.status(400).json({
          error: 'Invalid image signature. Only genuine JPG, PNG, and WebP files are accepted.',
        });
        return;
      }

      const purpose = req.query.purpose === 'thumbnail' ? 'thumbnail' : 'gallery';
      const maxWidth = purpose === 'thumbnail' ? 960 : 1800;

      try {
        const processed = await sharp(req.file.buffer, { limitInputPixels: 40_000_000 })
          .rotate()
          .resize({ width: maxWidth, withoutEnlargement: true })
          .webp({ quality: 82, effort: 4 })
          .toBuffer({ resolveWithObject: true });

        if (isCloudinaryConfigured()) {
          const cloudResult = await uploadToCloudinary(processed.data);
          res.json({
            url: cloudResult.url,
            width: cloudResult.width,
            height: cloudResult.height,
            sizeBytes: processed.info.size,
            storage: 'cloudinary',
          });
          return;
        }

        await fs.mkdir(UPLOAD_DIR, { recursive: true });
        const filename = `${crypto.randomUUID()}.webp`;
        const destPath = path.resolve(UPLOAD_DIR, filename);
        if (!destPath.startsWith(UPLOAD_DIR + path.sep)) {
          res.status(500).json({ error: 'Storage path validation failed.' });
          return;
        }
        await fs.writeFile(destPath, processed.data);

        res.json({
          url: `/uploads/${filename}`,
          width: processed.info.width,
          height: processed.info.height,
          sizeBytes: processed.info.size,
          storage: 'local',
        });
      } catch (error) {
        console.error('Image processing/upload error:', error);
        res.status(500).json({ error: 'Failed to process and store uploaded image.' });
      }
    }
  );

  // Public & Admin read works
  app.get('/api/works', async (req, res) => {
    const baseUrl = getFirestoreBaseUrl();
    const session = verifySessionToken(req.cookies?.[SESSION_COOKIE_NAME]);
    const authHeader = req.get('authorization');
    let idToken: string | undefined;

    if (session && authHeader?.startsWith('Bearer ')) {
      const candidate = authHeader.slice('Bearer '.length).trim();
      if (candidate) {
        try {
          const decoded = await adminAuth.verifyIdToken(candidate);
          if (decoded.email === ADMIN_EMAIL && decoded.email_verified === true) {
            idToken = candidate;
          }
        } catch {
          idToken = undefined;
        }
      }
    }

    try {
      const queryBody = idToken
        ? {
            structuredQuery: {
              from: [{ collectionId: 'works' }],
              orderBy: [{ field: { fieldPath: 'sortOrder' }, direction: 'ASCENDING' }],
              limit: 100,
            },
          }
        : {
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
          };

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }

      const resp = await fetch(`${baseUrl}:runQuery`, {
        method: 'POST',
        headers,
        body: JSON.stringify(queryBody),
      });

      if (!resp.ok) {
        const errBody = await resp.text();
        console.error('Firestore runQuery failed:', resp.status, errBody);
        res.status(502).json({ error: 'Failed to load portfolio works from database.' });
        return;
      }

      const results = (await resp.json()) as Array<{
        document?: { name: string; fields?: Record<string, Record<string, unknown>> };
      }>;
      const works = results
        .map((row) => (row.document ? decodeFirestoreWork(row.document) : null))
        .filter((w): w is Record<string, unknown> => w !== null)
        .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));

      res.setHeader('Cache-Control', 'no-store');
      res.json({ works, adminView: Boolean(idToken) });
    } catch (error) {
      console.error('Failed to fetch works:', error);
      res.status(500).json({ error: 'Unable to reach portfolio database.' });
    }
  });

  // Server-checked Create Work
  app.post(
    '/api/works',
    requireSameOrigin,
    requireDevSession,
    requireFirebaseAdmin,
    async (req: AdminRequest, res) => {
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

      const docName = `${getFirestoreDocRoot()}/works/${docId}`;
      const baseUrl = getFirestoreBaseUrl();

      try {
        const commitResp = await commitFirestoreWrites(req.firebaseIdToken!, [
          {
            currentDocument: { exists: false },
            update: {
              name: docName,
              fields: toFirestoreFields(work, req.firebaseUid!),
            },
            updateTransforms: [
              { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          },
        ]);

        if (!commitResp.ok) {
          const text = await commitResp.text();
          console.error('Firestore create work failed:', commitResp.status, text);
          res.status(commitResp.status === 403 ? 403 : 502).json({
            error: 'Database rejected work creation.',
          });
          return;
        }

        const docResp = await fetch(`${baseUrl}/works/${encodeURIComponent(docId)}`, {
          headers: { Authorization: `Bearer ${req.firebaseIdToken}` },
        });
        if (!docResp.ok) {
          res.status(201).json({
            work: {
              ...work,
              id: docId,
              ownerId: req.firebaseUid!,
            },
          });
          return;
        }
        const createdDoc = (await docResp.json()) as {
          name: string;
          fields?: Record<string, Record<string, unknown>>;
        };
        res.status(201).json({ work: decodeFirestoreWork(createdDoc) });
      } catch (error) {
        console.error('Create work error:', error);
        res.status(500).json({ error: 'Failed to create portfolio work.' });
      }
    }
  );

  // Server-checked Reorder Works (placed before /:id)
  app.patch(
    '/api/works/reorder',
    requireSameOrigin,
    requireDevSession,
    requireFirebaseAdmin,
    async (req: AdminRequest, res) => {
      const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : null;
      if (
        !orderedIds ||
        orderedIds.length === 0 ||
        orderedIds.length > 100 ||
        !orderedIds.every((id: unknown) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id))
      ) {
        res.status(400).json({ error: 'Invalid orderedIds list.' });
        return;
      }

      const docRoot = getFirestoreDocRoot();
      try {
        const writes = orderedIds.map((id: string, index: number) => ({
          currentDocument: { exists: true },
          updateMask: { fieldPaths: ['sortOrder', 'updatedAt'] },
          update: {
            name: `${docRoot}/works/${id}`,
            fields: {
              sortOrder: { integerValue: String(index) },
            },
          },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        }));

        const commitResp = await commitFirestoreWrites(req.firebaseIdToken!, writes);
        if (!commitResp.ok) {
          const text = await commitResp.text();
          console.error('Firestore reorder failed:', commitResp.status, text);
          res.status(commitResp.status === 403 ? 403 : 502).json({
            error: 'Failed to save new order.',
          });
          return;
        }
        res.json({ ok: true });
      } catch (error) {
        console.error('Reorder works error:', error);
        res.status(500).json({ error: 'Failed to save new order.' });
      }
    }
  );

  // Server-checked Seed Existing Works
  app.post(
    '/api/works/seed',
    requireSameOrigin,
    requireDevSession,
    requireFirebaseAdmin,
    async (req: AdminRequest, res) => {
      const items = Array.isArray(req.body?.works) ? req.body.works : null;
      if (!items || items.length === 0 || items.length > 20) {
        res.status(400).json({ error: 'Invalid seed works payload.' });
        return;
      }

      const baseUrl = getFirestoreBaseUrl();
      const docRoot = getFirestoreDocRoot();
      const writes: Array<Record<string, unknown>> = [];

      try {
        for (let idx = 0; idx < items.length; idx += 1) {
          const rawItem = items[idx];
          if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
            res.status(400).json({ error: 'Invalid seed entry format.' });
            return;
          }
          const validated = validateWorkPayload(
            { ...(rawItem as Record<string, unknown>), sortOrder: idx },
            true
          );
          if (!validated.data || !validated.data.id) {
            res.status(400).json({ error: validated.error || 'Invalid seed entry.' });
            return;
          }
          const work = validated.data;
          const docUrl = `${baseUrl}/works/${encodeURIComponent(work.id!)}`;
          const checkResp = await fetch(docUrl, {
            headers: { Authorization: `Bearer ${req.firebaseIdToken}` },
          });
          if (checkResp.ok) {
            continue;
          }

          writes.push({
            currentDocument: { exists: false },
            update: {
              name: `${docRoot}/works/${work.id!}`,
              fields: toFirestoreFields(work, req.firebaseUid!),
            },
            updateTransforms: [
              { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
              { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
            ],
          });
        }

        if (writes.length > 0) {
          const commitResp = await commitFirestoreWrites(req.firebaseIdToken!, writes);
          if (!commitResp.ok) {
            const text = await commitResp.text();
            throw new Error(`Seed commit failed: ${commitResp.status} ${text}`);
          }
        }

        const listResp = await fetch(`${baseUrl}:runQuery`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${req.firebaseIdToken}`,
          },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'works' }],
              orderBy: [{ field: { fieldPath: 'sortOrder' }, direction: 'ASCENDING' }],
              limit: 100,
            },
          }),
        });
        if (!listResp.ok) {
          res.status(201).json({ works: [] });
          return;
        }
        const results = (await listResp.json()) as Array<{
          document?: { name: string; fields?: Record<string, Record<string, unknown>> };
        }>;
        const works = results
          .map((r) => (r.document ? decodeFirestoreWork(r.document) : null))
          .filter((w): w is Record<string, unknown> => w !== null);

        res.status(201).json({ works });
      } catch (error) {
        console.error('Seed works error:', error);
        res.status(500).json({ error: 'Failed to migrate starter works to database.' });
      }
    }
  );

  // Server-checked Update Work
  app.put(
    '/api/works/:id',
    requireSameOrigin,
    requireDevSession,
    requireFirebaseAdmin,
    async (req: AdminRequest, res) => {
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

      const baseUrl = getFirestoreBaseUrl();
      const docUrl = `${baseUrl}/works/${encodeURIComponent(workId)}`;
      const docName = `${getFirestoreDocRoot()}/works/${workId}`;

      try {
        const updateFields = toFirestoreFields(validated.data);
        const maskFieldPaths = [...Object.keys(updateFields), 'updatedAt'];

        const commitResp = await commitFirestoreWrites(req.firebaseIdToken!, [
          {
            currentDocument: { exists: true },
            updateMask: { fieldPaths: maskFieldPaths },
            update: {
              name: docName,
              fields: updateFields,
            },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
          },
        ]);

        if (!commitResp.ok) {
          const text = await commitResp.text();
          console.error('Firestore update work failed:', commitResp.status, text);
          res.status(commitResp.status === 403 ? 403 : 502).json({
            error: 'Database rejected work update.',
          });
          return;
        }

        const updatedResp = await fetch(docUrl, {
          headers: { Authorization: `Bearer ${req.firebaseIdToken}` },
        });
        if (!updatedResp.ok) {
          res.json({ work: { ...validated.data, id: workId } });
          return;
        }
        const updatedDoc = (await updatedResp.json()) as {
          name: string;
          fields?: Record<string, Record<string, unknown>>;
        };
        res.json({ work: decodeFirestoreWork(updatedDoc) });
      } catch (error) {
        console.error('Update work error:', error);
        res.status(500).json({ error: 'Failed to update portfolio work.' });
      }
    }
  );

  // Server-checked Delete Work
  app.delete(
    '/api/works/:id',
    requireSameOrigin,
    requireDevSession,
    requireFirebaseAdmin,
    async (req: AdminRequest, res) => {
      const workId = req.params.id;
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(workId)) {
        res.status(400).json({ error: 'Invalid work ID.' });
        return;
      }

      const baseUrl = getFirestoreBaseUrl();
      try {
        const delResp = await fetch(`${baseUrl}/works/${encodeURIComponent(workId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${req.firebaseIdToken}` },
        });
        if (!delResp.ok) {
          res.status(delResp.status === 404 ? 404 : 502).json({
            error: 'Failed to delete portfolio work.',
          });
          return;
        }
        res.json({ deletedId: workId });
      } catch (error) {
        console.error('Delete work error:', error);
        res.status(500).json({ error: 'Failed to delete portfolio work.' });
      }
    }
  );

  // Return clean 404 JSON for unmatched API routes
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
