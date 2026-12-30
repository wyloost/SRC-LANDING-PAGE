import fs from 'node:fs';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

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

const firebaseConfig = loadFirebaseConfig();

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
    });

export const adminAuth = getAuth(adminApp);
export { firebaseConfig };
