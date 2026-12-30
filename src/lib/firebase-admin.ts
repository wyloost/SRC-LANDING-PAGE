import fs from 'node:fs';
import {
  cert,
  getApp,
  getApps,
  initializeApp,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

interface FirebaseAppletConfig {
  projectId: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  let fileConfig: Partial<FirebaseAppletConfig> = {};
  try {
    const raw = fs.readFileSync(
      new URL('../../firebase-applet-config.json', import.meta.url),
      'utf8'
    );
    fileConfig = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
  } catch {
    // Fallback to environment variables when JSON config is unavailable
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

function parseServiceAccountFromEnv(): {
  serviceAccount?: ServiceAccount;
  error?: string;
} {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) {
    return {
      error:
        'FIREBASE_SERVICE_ACCOUNT environment variable is not set. Add the Firebase service account JSON in Secrets or Vercel Environment Variables.',
    };
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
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
    const privateKey = rawPrivateKey.replace(/\\n/g, '\n').trim();

    if (!projectId || !clientEmail || !privateKey) {
      return {
        error:
          'FIREBASE_SERVICE_ACCOUNT JSON is missing required fields (project_id, client_email, private_key).',
      };
    }

    return {
      serviceAccount: {
        projectId,
        clientEmail,
        privateKey,
      },
    };
  } catch {
    return {
      error: 'FIREBASE_SERVICE_ACCOUNT contains invalid JSON.',
    };
  }
}

const firebaseConfig = loadFirebaseConfig();
const { serviceAccount, error: serviceAccountError } = parseServiceAccountFromEnv();

let adminDb: Firestore | null = null;
const firebaseAdminError: string | null = serviceAccountError || null;

if (serviceAccount) {
  const projectId = firebaseConfig.projectId || serviceAccount.projectId;
  const adminApp = getApps().length
    ? getApp()
    : initializeApp({
        credential: cert(serviceAccount),
        projectId,
      });

  const dbId = firebaseConfig.firestoreDatabaseId;
  adminDb =
    dbId && dbId !== '(default)'
      ? getFirestore(adminApp, dbId)
      : getFirestore(adminApp);
}

export { adminDb, firebaseAdminError, firebaseConfig };
