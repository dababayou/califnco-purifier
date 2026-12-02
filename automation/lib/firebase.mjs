// Firestore access through the Admin SDK, plus the product picker.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { AUTOMATION_DIR, env, log } from './env.mjs';
import { slugify } from './image.mjs';

export function hasCredentials() {
  return Boolean(env('FIREBASE_SERVICE_ACCOUNT'));
}

// Admin SDK is imported lazily so the pure helpers can be tested without it being initialised.
export async function initFirebase() {
  const { initializeApp, cert, getApps } = await import('firebase-admin/app');
  const { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  let text = env('FIREBASE_SERVICE_ACCOUNT');
  if (!text) throw new Error('Missing required environment variable: FIREBASE_SERVICE_ACCOUNT');
  if (!text.startsWith('{')) text = Buffer.from(text, 'base64').toString('utf8'); // allow base64
  let account;
  try {
    account = JSON.parse(text);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is not valid JSON');
  }
  if (getApps().length === 0) initializeApp({ credential: cert(account) });
  return { db: getFirestore(), FieldValue };
}

// Accepts a Firestore Timestamp, Date, number (ms), {seconds} or nothing. Missing sorts first.
export function toMillis(value) {
  if (value === null || value === undefined) return -1;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  return -1;
}

// Oldest lastPostedAt wins (missing counts as oldest). Ties go to the lowest sortIndex.
// forcedId picks a specific product instead.
export function pickProduct(products, forcedId = '') {
  if (!products.length) throw new Error('No products found. Run tools/seed.mjs first.');
  if (forcedId) {
    const forced = products.find((p) => p.id === forcedId);
    if (!forced) throw new Error(`POST_PRODUCT_ID "${forcedId}" does not match any product`);
    return forced;
  }
  return [...products].sort((a, b) => {
    const diff = toMillis(a.lastPostedAt) - toMillis(b.lastPostedAt);
    if (diff !== 0) return diff;
    const bySort = (a.sortIndex ?? Infinity) - (b.sortIndex ?? Infinity);
    if (bySort !== 0) return bySort;
    return String(a.id).localeCompare(String(b.id));
  })[0];
}

export async function loadProducts(db) {
  const snap = await db.collection('products').get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// Dry run helper when no Firebase credentials are available: use the repo catalog.
export function loadLocalProducts(file = path.resolve(AUTOMATION_DIR, '..', 'data', 'products.json')) {
  if (!existsSync(file)) throw new Error(`Catalog not found: ${file}`);
  return JSON.parse(readFileSync(file, 'utf8')).map((p, index) => ({
    id: slugify(p.name),
    name: p.name,
    category: p.category,
    description: p.desc,
    mrp: p.mrp,
    sortIndex: index,
  }));
}

// Records the post and marks the product as posted, in one atomic batch.
export async function recordPost(
  { db, FieldValue },
  { product, caption, hashtags, imageUrl, igMediaId }
) {
  const postRef = db.collection('socialPosts').doc();
  const batch = db.batch();
  batch.set(postRef, {
    productId: product.id,
    productName: product.name,
    caption,
    hashtags,
    imageUrl,
    igMediaId,
    postedAt: FieldValue.serverTimestamp(),
  });
  batch.set(db.collection('products').doc(product.id), { lastPostedAt: FieldValue.serverTimestamp() }, { merge: true });
  await batch.commit();
  log('firestore', `saved socialPosts/${postRef.id} and updated products/${product.id}.lastPostedAt`);
  return postRef.id;
}

export async function latestSocialPost(db) {
  const snap = await db.collection('socialPosts').orderBy('postedAt', 'desc').limit(1).get();
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ref: d.ref, ...d.data() };
}
