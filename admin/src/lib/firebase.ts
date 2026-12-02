import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const env = import.meta.env;

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

// Names of missing variables, so the UI can explain a broken setup instead of a blank page.
export const configMissing: string[] = Object.entries({
  VITE_FIREBASE_API_KEY: config.apiKey,
  VITE_FIREBASE_AUTH_DOMAIN: config.authDomain,
  VITE_FIREBASE_PROJECT_ID: config.projectId,
  VITE_FIREBASE_APP_ID: config.appId,
})
  .filter(([, value]) => !value)
  .map(([name]) => name);

const app = initializeApp({
  apiKey: config.apiKey || 'missing-config',
  authDomain: config.authDomain,
  projectId: config.projectId || 'missing-config',
  appId: config.appId || 'missing-config',
});

export const auth = getAuth(app);
export const db = getFirestore(app);
