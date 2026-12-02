// Offline smoke test for the pure helpers. No network, no credentials.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_HASHTAGS, normaliseHashtags, templateCaption, buildFinalText, parseJsonLoose, cleanModelAnswer, generatePost,
} from './lib/ai.mjs';
import { buildDeliveryUrl, socialPublicId, dateStamp } from './lib/cloudinary.mjs';
import { pickProduct, toMillis, loadLocalProducts } from './lib/firebase.mjs';
import { buildScenePrompt, slugify } from './lib/image.mjs';
import { waitForContainer, formatGraphError } from './lib/instagram.mjs';
import { env, stripLongDashes, withRetry } from './lib/env.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
let count = 0;
async function test(name, fn) {
  await fn();
  count++;
  console.log(`ok - ${name}`);
}

await test('normaliseHashtags strips, adds one hash, dedupes and caps', () => {
  assert.deepEqual(normaliseHashtags(['#Water Purifier', '##pure', 'PURE', ' #Clean_Water ', '', '#']), [
    '#WaterPurifier', '#pure', '#Clean_Water',
  ]);
  assert.deepEqual(normaliseHashtags('#a, #b #c'), ['#a', '#b', '#c']);
  const many = Array.from({ length: 30 }, (_, i) => `tag${i}`);
  assert.equal(normaliseHashtags(many).length, MAX_HASHTAGS);
  assert.deepEqual(normaliseHashtags(null), []);
});

await test('templateCaption is deterministic and sane', () => {
  const p = { name: 'AquaNova Pure RO 7L', category: 'Water Purifiers', description: 'A 7 litre purifier.' };
  const a = templateCaption(p);
  assert.deepEqual(a, templateCaption(p));
  assert.match(a.caption, /AquaNova Pure RO 7L/);
  assert.match(a.caption, /Download our app/);
  assert.equal(a.hashtags.length, MAX_HASHTAGS);
  assert.ok(a.hashtags.every((t) => /^#[\p{L}\p{N}_]+$/u.test(t)));
  assert.ok(!/(Rs\.?|₹)\s?\d/.test(a.caption), 'no price in caption');
  assert.ok(templateCaption({ name: 'X', category: 'Unknown', description: '' }).caption.length > 20);
});

await test('buildFinalText stays under 2200 characters', () => {
  const tags = normaliseHashtags(Array.from({ length: 12 }, (_, i) => `tag${i}`));
  const short = buildFinalText('Hello world', tags);
  assert.equal(short, `Hello world\n\n${tags.join(' ')}`);
  const long = buildFinalText('word '.repeat(1000), tags);
  assert.ok(long.length <= 2200, `length ${long.length}`);
  assert.ok(long.endsWith(tags.join(' ')));
  assert.ok(long.includes('...'));
});

await test('parseJsonLoose and cleanModelAnswer', () => {
  const fenced = '```json\n{"caption":"Hi there #ad","hashtags":["a","b","c","d"]}\n```';
  const parsed = cleanModelAnswer(parseJsonLoose(fenced));
  assert.equal(parsed.caption, 'Hi there');
  assert.equal(parsed.hashtags.length, 4);
  assert.throws(() => parseJsonLoose('no json here'));
  assert.throws(() => cleanModelAnswer({ caption: '', hashtags: ['a', 'b', 'c'] }));
  assert.throws(() => cleanModelAnswer({ caption: 'x', hashtags: ['a'] }));
  const dash = cleanModelAnswer({ caption: `Pure ${String.fromCharCode(0x2014)} always`, hashtags: ['a', 'b', 'c'] });
  assert.equal(dash.caption, 'Pure - always');
});

await test('generatePost falls through providers to the template', async () => {
  const p = { name: 'Test', category: 'Filters', description: 'd' };
  const bad = async () => { throw new Error('down'); };
  const r1 = await generatePost(p, { providers: [['groq', bad], ['gemini', bad]] });
  assert.equal(r1.source, 'template');
  const good = async () => JSON.stringify({ caption: 'Nice', hashtags: ['x', 'y', 'z'] });
  const r2 = await generatePost(p, { providers: [['groq', bad], ['gemini', good]] });
  assert.equal(r2.source, 'gemini');
  const r3 = await generatePost(p, { providers: [['groq', async () => 'garbage']] });
  assert.equal(r3.source, 'template');
});

await test('Cloudinary URL builder and public id', () => {
  assert.equal(
    buildDeliveryUrl('democloud', 'social/abc-20261130'),
    'https://res.cloudinary.com/democloud/image/upload/f_jpg,q_auto:good,w_1080,h_1080,c_fill/social/abc-20261130.jpg'
  );
  assert.equal(dateStamp(new Date('2026-11-30T03:30:00Z')), '20261130');
  assert.equal(socialPublicId('abc', new Date('2026-01-05T00:00:00Z')), 'social/abc-20260105');
});

await test('pickProduct chooses oldest lastPostedAt, missing first, ties by sortIndex', () => {
  const ts = (ms) => ({ toMillis: () => ms });
  const products = [
    { id: 'a', sortIndex: 0, lastPostedAt: ts(5000) },
    { id: 'b', sortIndex: 2, lastPostedAt: ts(1000) },
    { id: 'c', sortIndex: 1, lastPostedAt: ts(1000) },
  ];
  assert.equal(pickProduct(products).id, 'c');
  assert.equal(pickProduct([...products, { id: 'd', sortIndex: 9 }]).id, 'd');
  assert.equal(pickProduct([{ id: 'z', sortIndex: 5 }, { id: 'y', sortIndex: 3 }]).id, 'y');
  assert.equal(pickProduct(products, 'a').id, 'a');
  assert.throws(() => pickProduct(products, 'nope'));
  assert.throws(() => pickProduct([]));
  assert.equal(toMillis(undefined), -1);
  assert.equal(toMillis(new Date(42)), 42);
  assert.equal(toMillis({ seconds: 2 }), 2000);
});

await test('scene prompt uses the catalog visual and local catalog loads', () => {
  const products = loadLocalProducts();
  assert.equal(products.length, 60);
  const prompt = buildScenePrompt(products[0]);
  assert.ok(prompt.startsWith('Lifestyle advertising photo of AquaNova Crystal'));
  assert.match(prompt, /wall mounted white and blue RO UV water purifier/);
  assert.match(prompt, /bright modern Indian kitchen/);
  assert.equal(slugify(products[0].name), products[0].id);
});

await test('waitForContainer polls until FINISHED and fails on ERROR or timeout', async () => {
  process.env.IG_ACCESS_TOKEN = 'test-token';
  const respond = (statuses) => {
    let i = 0;
    return async () => {
      const status_code = statuses[Math.min(i++, statuses.length - 1)];
      return { ok: true, status: 200, text: async () => JSON.stringify({ status_code }) };
    };
  };
  const noSleep = async () => {};
  await waitForContainer('1', { fetchFn: respond(['IN_PROGRESS', 'IN_PROGRESS', 'FINISHED']), sleepFn: noSleep });
  await assert.rejects(waitForContainer('1', { fetchFn: respond(['ERROR']), sleepFn: noSleep }), /ERROR/);
  await assert.rejects(waitForContainer('1', { fetchFn: respond(['EXPIRED']), sleepFn: noSleep }), /EXPIRED/);
  await assert.rejects(
    waitForContainer('1', { fetchFn: respond(['IN_PROGRESS']), sleepFn: noSleep, intervalMs: 3000, timeoutMs: 9000 }),
    /not FINISHED/
  );
});

await test('Graph errors are surfaced and env treats empty as unset', () => {
  const msg = formatGraphError(400, { error: { message: 'Invalid token', type: 'OAuthException', code: 190, fbtrace_id: 'T1' } });
  assert.match(msg, /Invalid token/);
  assert.match(msg, /code=190/);
  process.env.SOME_EMPTY = '';
  assert.equal(env('SOME_EMPTY', 'fallback'), 'fallback');
});

await test('withRetry retries then succeeds or throws', async () => {
  let n = 0;
  const v = await withRetry('x', async () => { if (++n < 3) throw new Error('no'); return 'ok'; }, { sleepFn: async () => {} });
  assert.equal(v, 'ok');
  await assert.rejects(withRetry('y', async () => { throw new Error('bad'); }, { sleepFn: async () => {} }), /failed after 3 attempts/);
  assert.equal(stripLongDashes(`a${String.fromCharCode(0x2013)}b`), 'a-b');
});

await test('no em-dashes or en-dashes in automation sources', () => {
  const bad = [String.fromCharCode(0x2014), String.fromCharCode(0x2013)];
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === 'package-lock.json') continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.(mjs|json|md|yml|example)$/.test(e.name)) files.push(full);
    }
  };
  walk(here);
  walk(path.resolve(here, '..', '.github'));
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    for (const ch of bad) assert.ok(!text.includes(ch), `${f} contains a dash character`);
  }
});

console.log(`\n${count} tests passed`);
