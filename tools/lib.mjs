// Shared helpers for the one-off tools.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const TOOLS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(TOOLS_DIR, '..', 'data');
export const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
export const IMAGES_FILE = path.join(DATA_DIR, 'images.json');

// Minimal .env loader so no extra dependency is needed. Real env vars win.
export function loadDotEnv(file = path.join(TOOLS_DIR, '.env')) {
  if (!existsSync(file)) return;
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined || process.env[key] === '') process.env[key] = value;
  }
}
loadDotEnv();

// Product document id. Must match the contract in ARCHITECTURE.md.
export function slugify(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Dealer price: 72 percent of MRP, rounded to the nearest 10 rupees.
export function wholesalePrice(mrp) {
  return Math.round((mrp * 0.72) / 10) * 10;
}

// Deterministic fake stock between 20 and 200 (inclusive).
export function stockFor(index) {
  return 20 + ((index * 53 + 17) % 181);
}

// Returns products with id and sortIndex added. The array order is the sort order.
export function loadProducts() {
  const raw = JSON.parse(readFileSync(PRODUCTS_FILE, 'utf8'));
  if (!Array.isArray(raw)) throw new Error('data/products.json must be an array');
  return raw.map((p, index) => ({ ...p, id: slugify(p.name), sortIndex: index }));
}

export function loadImages() {
  if (!existsSync(IMAGES_FILE)) return {};
  try {
    return JSON.parse(readFileSync(IMAGES_FILE, 'utf8'));
  } catch {
    throw new Error(`Could not parse ${IMAGES_FILE}. Fix or delete it.`);
  }
}

export function buildPrompt(product) {
  return (
    `Professional studio product photo of ${product.name}, ${product.visual}. ` +
    'Isolated on a clean pure white background, soft natural shadow, centered, sharp focus, ' +
    'e-commerce catalog style, photorealistic, no text, no logo, no watermark, no people'
  );
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Firebase Admin init. Order: FIREBASE_SERVICE_ACCOUNT, tools/serviceAccount.json,
// GOOGLE_APPLICATION_CREDENTIALS. Imported lazily so offline tests do not need credentials.
export async function initAdmin() {
  const { initializeApp, cert, applicationDefault, getApps } = await import('firebase-admin/app');
  const { getFirestore, FieldValue, Timestamp } = await import('firebase-admin/firestore');
  const { getAuth } = await import('firebase-admin/auth');

  if (getApps().length === 0) {
    const fileCandidate = path.join(TOOLS_DIR, 'serviceAccount.json');
    let credential;
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      let text = process.env.FIREBASE_SERVICE_ACCOUNT.trim();
      if (!text.startsWith('{')) text = Buffer.from(text, 'base64').toString('utf8');
      credential = cert(JSON.parse(text));
    } else if (existsSync(fileCandidate)) {
      credential = cert(JSON.parse(readFileSync(fileCandidate, 'utf8')));
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      credential = applicationDefault();
    } else {
      throw new Error(
        'No Firebase Admin credentials. Set FIREBASE_SERVICE_ACCOUNT, save tools/serviceAccount.json, ' +
          'or set GOOGLE_APPLICATION_CREDENTIALS.'
      );
    }
    initializeApp({ credential });
  }
  return { db: getFirestore(), auth: getAuth(), FieldValue, Timestamp };
}
