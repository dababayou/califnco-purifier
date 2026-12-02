// Small shared helpers: .env loading, env access, logging, retry.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const AUTOMATION_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Minimal .env loader so no extra dependency is needed. Real env vars win.
export function loadDotEnv(file = path.join(AUTOMATION_DIR, '.env')) {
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

// GitHub Actions passes unset secrets as empty strings, so empty counts as missing.
export function env(name, fallback = '') {
  const v = process.env[name];
  return v === undefined || v.trim() === '' ? fallback : v.trim();
}

export function requireEnv(...names) {
  const missing = names.filter((n) => !env(n));
  if (missing.length) throw new Error(`Missing required environment variable(s): ${missing.join(', ')}`);
  return names.map((n) => env(n));
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function log(step, message) {
  console.log(`[${step}] ${message}`);
}

// Retries fn up to `attempts` times with exponential backoff (baseMs, 2x, 4x ...).
export async function withRetry(label, fn, { attempts = 3, baseMs = 2000, sleepFn = sleep } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      log('retry', `${label} attempt ${attempt}/${attempts} failed: ${err.message}`);
      if (attempt < attempts) await sleepFn(baseMs * 2 ** (attempt - 1));
    }
  }
  throw new Error(`${label} failed after ${attempts} attempts: ${lastError.message}`);
}

// The house style bans long dashes in anything we publish. Replace them with a hyphen.
const LONG_DASHES = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`, 'g');
export function stripLongDashes(text) {
  return String(text).replace(LONG_DASHES, '-');
}
