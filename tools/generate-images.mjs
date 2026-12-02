// Generates one catalog image per product, uploads it to Cloudinary and records the URL in
// data/images.json. Resumable: the file is saved after every product and known ids are skipped.
//
// Usage:
//   node generate-images.mjs [--only <id>] [--regen <id>] [--limit <n>]
//                            [--provider pollinations|hf] [--dry-run]
import { writeFileSync, renameSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { InferenceClient } from '@huggingface/inference';
import { IMAGES_FILE, loadProducts, loadImages, buildPrompt, sleep } from './lib.mjs';

const PAUSE_MS = 3000;
const MAX_ATTEMPTS = 3;

export function parseArgs(argv) {
  const args = { only: null, regen: null, limit: Infinity, provider: null, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`Missing value for ${a}`);
      return v;
    };
    if (a === '--only') args.only = next();
    else if (a === '--regen') args.regen = next();
    else if (a === '--limit') {
      args.limit = Number(next());
      if (!Number.isInteger(args.limit) || args.limit < 1) throw new Error('--limit needs a positive integer');
    } else if (a === '--provider') {
      args.provider = next();
      if (!['pollinations', 'hf'].includes(args.provider)) throw new Error('--provider must be pollinations or hf');
    } else if (a === '--dry-run') args.dryRun = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return args;
}

function chooseProvider(args) {
  if (args.provider) return args.provider;
  return process.env.HF_TOKEN ? 'hf' : 'pollinations';
}

const HF_MODEL = 'black-forest-labs/FLUX.1-schnell';

async function requestImage(provider, prompt, seed) {
  let res;
  if (provider === 'hf') {
    if (!process.env.HF_TOKEN) throw new Error('HF_TOKEN is not set');
    const endpoint = process.env.HF_IMAGE_URL;
    if (!endpoint) {
      const client = new InferenceClient(process.env.HF_TOKEN);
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
        Authorization: `Bearer ${process.env.HF_TOKEN}`,
        'Content-Type': 'application/json',
        Accept: 'image/*',
      },
      body: JSON.stringify({ inputs: prompt }),
      signal: AbortSignal.timeout(180000),
    });
  } else {
    const params = new URLSearchParams({
      width: '1024',
      height: '1024',
      model: process.env.POLLINATIONS_MODEL || 'flux',
      seed: String(seed),
    });
    res = await fetch(`https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}?${params}`, {
      headers: { Authorization: `Bearer ${process.env.POLLINATIONS_API_KEY}` },
      signal: AbortSignal.timeout(180000),
    });
  }
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    throw new Error(`HTTP ${res.status} from ${provider}: ${body}`);
  }
  if (!contentType.startsWith('image/')) {
    const body = (await res.text()).slice(0, 200);
    throw new Error(`Expected image/*, got "${contentType}" from ${provider}: ${body}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length < 2000) throw new Error(`Image from ${provider} is suspiciously small (${buffer.length} bytes)`);
  return { buffer, contentType: contentType.split(';')[0].trim() };
}

async function generateWithRetry(provider, prompt, seed) {
  let lastError;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      // Change the seed on retries so a bad cached result is not returned again.
      return await requestImage(provider, prompt, seed + (attempt - 1) * 1000);
    } catch (err) {
      lastError = err;
      console.log(`    attempt ${attempt}/${MAX_ATTEMPTS} failed: ${err.message}`);
      if (attempt < MAX_ATTEMPTS) await sleep(2000 * 2 ** (attempt - 1));
    }
  }
  throw lastError;
}

// Unsigned upload. To replace an existing image with --regen, enable "Overwrite" in the preset.
async function uploadToCloudinary({ buffer, contentType, id }) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const preset = process.env.CLOUDINARY_UPLOAD_PRESET;
  if (!cloud || !preset) throw new Error('Set CLOUDINARY_CLOUD_NAME and CLOUDINARY_UPLOAD_PRESET');
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: contentType }), `${id}.${contentType.split('/')[1] || 'jpg'}`);
  form.append('upload_preset', preset);
  form.append('public_id', `purifier/${id}`);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(120000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.secure_url) {
    throw new Error(`Cloudinary upload failed (HTTP ${res.status}): ${json.error?.message || JSON.stringify(json).slice(0, 200)}`);
  }
  return json.secure_url;
}

function saveImages(images) {
  // Write then rename so an interrupted run never leaves a half written file.
  const tmp = `${IMAGES_FILE}.tmp`;
  writeFileSync(tmp, JSON.stringify(images, null, 2) + '\n');
  renameSync(tmp, IMAGES_FILE);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const provider = chooseProvider(args);
  if (!args.dryRun) {
    const providerKey = provider === 'hf' ? 'HF_TOKEN' : 'POLLINATIONS_API_KEY';
    for (const name of [providerKey, 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_UPLOAD_PRESET']) {
      if (!process.env[name]) throw new Error(`Set ${name} before generating images`);
    }
  }
  const products = loadProducts();
  const images = loadImages();

  let targets = products;
  const wantedId = args.regen || args.only;
  if (wantedId) {
    targets = products.filter((p) => p.id === wantedId);
    if (targets.length === 0) throw new Error(`No product with id "${wantedId}"`);
  }
  const force = Boolean(args.regen);
  const pending = targets.filter((p) => force || !images[p.id]);
  const skipped = targets.length - pending.length;
  const work = pending.slice(0, args.limit);

  console.log(`Provider: ${provider}${args.dryRun ? ' (dry run)' : ''}`);
  console.log(`Products: ${targets.length} selected, ${skipped} already done, ${work.length} to generate`);

  let ok = 0;
  const failed = [];
  for (let i = 0; i < work.length; i++) {
    const p = work[i];
    const tag = `[${i + 1}/${work.length}] ${p.id}`;
    const prompt = buildPrompt(p);
    if (args.dryRun) {
      console.log(`${tag}\n    ${prompt}`);
      continue;
    }
    try {
      console.log(`${tag}: generating`);
      const seed = force ? Math.floor(Math.random() * 1e6) : p.sortIndex + 1;
      const img = await generateWithRetry(provider, prompt, seed);
      console.log(`${tag}: uploading ${Math.round(img.buffer.length / 1024)} KB`);
      images[p.id] = await uploadToCloudinary({ ...img, id: p.id });
      saveImages(images);
      ok++;
      console.log(`${tag}: done ${images[p.id]}`);
    } catch (err) {
      failed.push(p.id);
      console.log(`${tag}: FAILED ${err.message}`);
    }
    if (i < work.length - 1) await sleep(PAUSE_MS);
  }

  if (args.dryRun) return;
  console.log(`\nFinished. ok=${ok} failed=${failed.length} total with image=${Object.keys(images).length}/${products.length}`);
  if (failed.length) {
    console.log(`Failed ids (re-run the same command to retry): ${failed.join(', ')}`);
    process.exitCode = 1;
  }
}

// Only run when executed directly, so the test script can import parseArgs.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  });
}
