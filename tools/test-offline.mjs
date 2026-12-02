// Offline smoke test for the pure helpers. No network, no credentials.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { slugify, wholesalePrice, stockFor, loadProducts, buildPrompt } from './lib.mjs';
import { parseArgs } from './generate-images.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
let count = 0;
function test(name, fn) {
  fn();
  count++;
  console.log(`ok - ${name}`);
}

test('slugify', () => {
  assert.equal(slugify('AquaNova Crystal RO+UV Water Purifier 8L'), 'aquanova-crystal-ro-uv-water-purifier-8l');
  assert.equal(slugify('  --Hello,   World!!  '), 'hello-world');
  assert.equal(slugify('A/B  C'), 'a-b-c');
});

test('wholesalePrice is 72 percent rounded to 10', () => {
  assert.equal(wholesalePrice(14999), 10800); // 10799.28 -> 10800
  assert.equal(wholesalePrice(2999), 2160); // 2159.28 -> 2160
  assert.equal(wholesalePrice(149), 110); // 107.28 -> 110
  assert.equal(wholesalePrice(1000), 720);
});

test('stockFor is deterministic and within 20..200', () => {
  for (let i = 0; i < 500; i++) {
    const s = stockFor(i);
    assert.ok(Number.isInteger(s) && s >= 20 && s <= 200, `index ${i} gave ${s}`);
    assert.equal(s, stockFor(i));
  }
  assert.notEqual(stockFor(0), stockFor(1));
});

test('loadProducts returns the catalog with unique ids and sortIndex', () => {
  const products = loadProducts();
  assert.equal(products.length, 60);
  assert.equal(new Set(products.map((p) => p.id)).size, 60);
  products.forEach((p, i) => {
    assert.equal(p.sortIndex, i);
    assert.ok(p.name && p.visual && p.desc && p.mrp > 0);
    assert.equal(p.id, slugify(p.name));
  });
});

test('buildPrompt follows the required shape', () => {
  const prompt = buildPrompt({ name: 'Test Purifier', visual: 'a white box' });
  assert.ok(prompt.startsWith('Professional studio product photo of Test Purifier, a white box. '));
  assert.ok(prompt.endsWith('no text, no logo, no watermark, no people'));
});

test('parseArgs', () => {
  const a = parseArgs(['--limit', '3', '--provider', 'hf', '--dry-run', '--only', 'x']);
  assert.equal(a.limit, 3);
  assert.equal(a.provider, 'hf');
  assert.equal(a.dryRun, true);
  assert.equal(a.only, 'x');
  assert.throws(() => parseArgs(['--provider', 'nope']));
  assert.throws(() => parseArgs(['--bogus']));
  assert.throws(() => parseArgs(['--limit', '0']));
});

test('generate-images --dry-run prints prompts and needs no credentials', () => {
  const r = spawnSync(process.execPath, [
    'generate-images.mjs', '--dry-run', '--regen', 'aquanova-crystal-ro-uv-water-purifier-8l',
  ], {
    cwd: here,
    encoding: 'utf8',
    env: { ...process.env, HF_TOKEN: '', CLOUDINARY_CLOUD_NAME: '', CLOUDINARY_UPLOAD_PRESET: '' },
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Professional studio product photo of AquaNova Crystal/);
  assert.match(r.stdout, /1 to generate/);
});

test('seed --dry-run needs no credentials', () => {
  const r = spawnSync(process.execPath, ['seed.mjs', '--dry-run'], { cwd: here, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /60 products/);
});

test('no em-dashes or en-dashes in tool sources', () => {
  const bad = [String.fromCharCode(0x2014), String.fromCharCode(0x2013)];
  for (const f of readdirSync(here)) {
    if (!/\.(mjs|json|md|example)$/.test(f) || f === 'package-lock.json') continue;
    const text = readFileSync(path.join(here, f), 'utf8');
    for (const ch of bad) assert.ok(!text.includes(ch), `${f} contains a dash character`);
  }
});

console.log(`\n${count} tests passed`);
