// Marketing scene image generation. Hugging Face when HF_TOKEN is set, otherwise Pollinations.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { InferenceClient } from '@huggingface/inference';
import { AUTOMATION_DIR, env, log, withRetry } from './env.mjs';

// Same slug rule as tools/lib.mjs, which defines the product document id.
export function slugify(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Firestore products do not store the visual description, but data/products.json (in the same
// repo) does. Look it up by id and fall back to the product description.
let visualCache = null;
export function visualFor(product, catalogFile = path.resolve(AUTOMATION_DIR, '..', 'data', 'products.json')) {
  if (!visualCache) {
    visualCache = new Map();
    if (existsSync(catalogFile)) {
      for (const p of JSON.parse(readFileSync(catalogFile, 'utf8'))) visualCache.set(slugify(p.name), p.visual);
    }
  }
  return visualCache.get(product.id) || product.visual || product.description || product.category || 'water purifier';
}

export function buildScenePrompt(product) {
  return (
    `Lifestyle advertising photo of ${product.name} installed in a bright modern Indian kitchen, ` +
    `${visualFor(product)}, soft daylight, photorealistic, square composition, no text, no logo`
  );
}

export function loadCatalogImageUrls() {
  const file = path.resolve(AUTOMATION_DIR, '..', 'data', 'images.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
}

const HF_MODEL = 'black-forest-labs/FLUX.1-schnell';

async function requestImage(provider, prompt, seed) {
  let res;
  if (provider === 'hf') {
    const endpoint = env('HF_IMAGE_URL');
    if (!endpoint) {
      const client = new InferenceClient(env('HF_TOKEN'));
      const image = await client.textToImage(
        { model: HF_MODEL, provider: 'fal-ai', inputs: prompt, parameters: { width: 1024, height: 1024, seed } },
        { signal: AbortSignal.timeout(180000) },
      );
      const buffer = Buffer.from(await image.arrayBuffer());
      if (!image.type.startsWith('image/') || buffer.length < 2000) {
        throw new Error('Hugging Face did not return a usable image');
      }
      return { buffer, contentType: image.type.split(';')[0] };
    }
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env('HF_TOKEN')}`,
        'Content-Type': 'application/json',
        Accept: 'image/*',
      },
      body: JSON.stringify({ inputs: prompt }),
      signal: AbortSignal.timeout(180000),
    });
  } else {
    const params = new URLSearchParams({ width: '1024', height: '1024', model: env('POLLINATIONS_MODEL', 'flux'), seed: String(seed) });
    res = await fetch(`https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}?${params}`, {
      headers: { Authorization: `Bearer ${env('POLLINATIONS_API_KEY')}` },
      signal: AbortSignal.timeout(180000),
    });
  }
  const type = res.headers.get('content-type') || '';
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${provider}: ${(await res.text()).slice(0, 200)}`);
  if (!type.startsWith('image/')) {
    throw new Error(`Expected image/*, got "${type}" from ${provider}: ${(await res.text()).slice(0, 200)}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length < 2000) throw new Error(`Image from ${provider} is only ${buffer.length} bytes`);
  return { buffer, contentType: type.split(';')[0].trim() };
}

export async function generateSceneImage(product) {
  const provider = env('HF_TOKEN') ? 'hf' : 'pollinations';
  if (provider === 'pollinations' && !env('POLLINATIONS_API_KEY')) {
    throw new Error('Set POLLINATIONS_API_KEY or HF_TOKEN for AI image generation');
  }
  const prompt = buildScenePrompt(product);
  log('image', `provider=${provider}`);
  log('image', `prompt: ${prompt}`);
  const img = await withRetry(
    'image generation',
    (attempt) => requestImage(provider, prompt, Math.floor(Math.random() * 1e6) + attempt),
    { attempts: 3, baseMs: 3000 }
  );
  log('image', `received ${Math.round(img.buffer.length / 1024)} KB ${img.contentType}`);
  return img;
}
