import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';

export function initFirebase() {
  if (getApps().length > 0) return getApp();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set');
  const account = JSON.parse(raw) as Record<string, unknown>;
  if (typeof account.private_key === 'string') {
    account.private_key = account.private_key.replace(/\\n/g, '\n');
  }
  return initializeApp({ credential: cert(account as Parameters<typeof cert>[0]) });
}
