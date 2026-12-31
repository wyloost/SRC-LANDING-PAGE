import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import dotenv from 'dotenv';
import {
  cert,
  getApp,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

dotenv.config();

interface FirebaseAppletConfig {
  projectId: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
}

const ADMIN_APP_NAME = 'portfolio-admin';

function loadFirebaseConfig(): FirebaseAppletConfig {
  let fileConfig: Partial<FirebaseAppletConfig> = {};

  try {
    const req = createRequire(import.meta.url);
    fileConfig = req('../../firebase-applet-config.json') as Partial<FirebaseAppletConfig>;
  } catch {
    const candidatePaths = [
      new URL('../../firebase-applet-config.json', import.meta.url),
      new URL('../firebase-applet-config.json', import.meta.url),
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
    ];
    for (const candidate of candidatePaths) {
      try {
        const raw = fs.readFileSync(candidate, 'utf8');
        fileConfig = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
        break;
      } catch {
        // Try next candidate
      }
    }
  }

  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    fileConfig.projectId ||
    ''
  ).trim();

  const firestoreDatabaseId = (
    process.env.FIREBASE_DATABASE_ID ||
    process.env.VITE_FIREBASE_DATABASE_ID ||
    fileConfig.firestoreDatabaseId ||
    '(default)'
  ).trim();

  const apiKey = (
    process.env.FIREBASE_API_KEY ||
    process.env.VITE_FIREBASE_API_KEY ||
    fileConfig.apiKey ||
    ''
  ).trim();

  return {
    ...fileConfig,
    projectId,
    firestoreDatabaseId,
    apiKey,
  };
}

function stripOuterQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function tryParseJsonObject(raw: string): Record<string, unknown> | null {
  const candidates = [raw, stripOuterQuotes(raw)];

  for (const candidate of candidates) {
    if (!candidate) continue;

    // 1. Direct JSON object parse (or double-encoded JSON string)
    try {
      let parsed: unknown = JSON.parse(candidate);
      if (typeof parsed === 'string') {
        parsed = JSON.parse(parsed);
      }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try next strategy
    }

    // 2. Repair literal newlines/CR pasted inside JSON string values (common in Vercel/UI forms)
    try {
      const normalizedNewlines = candidate
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/"private_key"\s*:\s*"([\s\S]*?)"/g, (_m, keyBody: string) => {
          const escaped = keyBody.replace(/\n/g, '\\n');
          return `"private_key":"${escaped}"`;
        });
      const parsed = JSON.parse(normalizedNewlines) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try next strategy
    }
  }

  // 3. Base64-encoded JSON service account
  try {
    const cleaned = stripOuterQuotes(raw).replace(/\s+/g, '');
    if (/^[A-Za-z0-9+/=_-]+$/.test(cleaned) && cleaned.length > 64) {
      const decoded = Buffer.from(cleaned, 'base64').toString('utf8').trim();
      if (decoded.startsWith('{')) {
        const parsed = JSON.parse(decoded) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      }
    }
  } catch {
    // Not valid base64 JSON
  }

  return null;
}

function normalizePrivateKey(rawKey: string): string {
  let key = rawKey.trim();
  // Unescape double-escaped or single-escaped newline sequences
  key = key.replace(/\\\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r\n/g, '\n').trim();
  return key;
}

export function parseServiceAccountFromEnv(
  rawOverride?: string
): {
  serviceAccount?: ServiceAccount;
  error?: string;
} {
  const raw = (rawOverride ?? process.env.FIREBASE_SERVICE_ACCOUNT ?? '').trim();
  if (!raw) {
    return {
      error:
        'FIREBASE_SERVICE_ACCOUNT environment variable is not set. Add the Firebase service account JSON in Secrets or Vercel Environment Variables.',
    };
  }

  const parsed = tryParseJsonObject(raw);
  if (!parsed) {
    return {
      error:
        'FIREBASE_SERVICE_ACCOUNT contains invalid JSON. Paste the raw service account JSON object (or base64-encoded JSON).',
    };
  }

  const projectId =
    typeof parsed.project_id === 'string'
      ? parsed.project_id.trim()
      : typeof parsed.projectId === 'string'
        ? parsed.projectId.trim()
        : '';
  const clientEmail =
    typeof parsed.client_email === 'string'
      ? parsed.client_email.trim()
      : typeof parsed.clientEmail === 'string'
        ? parsed.clientEmail.trim()
        : '';
  const rawPrivateKey =
    typeof parsed.private_key === 'string'
      ? parsed.private_key
      : typeof parsed.privateKey === 'string'
        ? parsed.privateKey
        : '';
  const privateKey = normalizePrivateKey(rawPrivateKey);

  if (!projectId || !clientEmail || !privateKey) {
    return {
      error:
        'FIREBASE_SERVICE_ACCOUNT JSON is missing required fields (project_id, client_email, private_key).',
    };
  }

  if (!privateKey.includes('BEGIN') || !privateKey.includes('PRIVATE KEY')) {
    return {
      error:
        'FIREBASE_SERVICE_ACCOUNT private_key is malformed (missing PEM BEGIN/END header).',
    };
  }

  return {
    serviceAccount: {
      projectId,
      clientEmail,
      privateKey,
    },
  };
}

const firebaseConfig = loadFirebaseConfig();

let cachedAdminDb: Firestore | null = null;
let cachedEnvSignature: string | null = null;
let cachedError: string | null = null;

export function getFirebaseAdminState(): {
  adminDb: Firestore | null;
  error: string | null;
} {
  const currentRaw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (cachedAdminDb && cachedEnvSignature === currentRaw) {
    return { adminDb: cachedAdminDb, error: null };
  }
  if (cachedEnvSignature === currentRaw && cachedError) {
    return { adminDb: null, error: cachedError };
  }

  cachedEnvSignature = currentRaw;
  cachedAdminDb = null;
  cachedError = null;

  const { serviceAccount, error } = parseServiceAccountFromEnv(currentRaw);
  if (!serviceAccount) {
    cachedError = error || 'FIREBASE_SERVICE_ACCOUNT is not configured.';
    return { adminDb: null, error: cachedError };
  }

  try {
    const projectId = firebaseConfig.projectId || serviceAccount.projectId;
    const existingApp: App | undefined = getApps().find((a) => a.name === ADMIN_APP_NAME);
    const adminApp =
      existingApp ||
      initializeApp(
        {
          credential: cert(serviceAccount),
          projectId,
        },
        ADMIN_APP_NAME
      );

    const dbId = firebaseConfig.firestoreDatabaseId;
    cachedAdminDb =
      dbId && dbId !== '(default)'
        ? getFirestore(adminApp, dbId)
        : getFirestore(adminApp);
    return { adminDb: cachedAdminDb, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    cachedError = `Failed to initialize firebase-admin with FIREBASE_SERVICE_ACCOUNT: ${msg}`;
    return { adminDb: null, error: cachedError };
  }
}

const initialState = getFirebaseAdminState();
export const adminDb = initialState.adminDb;
export const firebaseAdminError = initialState.error;
export { firebaseConfig };
