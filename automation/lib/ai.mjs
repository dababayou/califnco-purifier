// Caption and hashtag generation. Groq first, Gemini second, with a template for dry runs.
import { env, log, stripLongDashes, withRetry } from './env.mjs';

export const MAX_CAPTION_CHARS = 2200; // Instagram limit
export const MAX_HASHTAGS = 5;

// ---------- pure helpers (covered by test-offline.mjs) ----------

// Accepts an array or a string. Returns unique "#Tag" strings, at most MAX_HASHTAGS.
export function normaliseHashtags(input, max = MAX_HASHTAGS) {
  const list = Array.isArray(input) ? input : String(input ?? '').split(/[\s,]+/);
  const seen = new Set();
  const out = [];
  for (const item of list) {
    // Remove spaces, hash signs and anything that cannot be part of a hashtag.
    const clean = String(item ?? '').replace(/[^\p{L}\p{N}_]/gu, '');
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(`#${clean}`);
    if (out.length >= max) break;
  }
  return out;
}

// Caption + blank line + hashtags, kept under the Instagram limit by trimming the caption.
export function buildFinalText(caption, hashtags, limit = MAX_CAPTION_CHARS) {
  const tags = hashtags.join(' ');
  const tail = tags ? `\n\n${tags}` : '';
  let body = String(caption).trim();
  if (body.length + tail.length > limit) {
    const room = limit - tail.length - 3;
    body = body.slice(0, Math.max(room, 0));
    const lastSpace = body.lastIndexOf(' ');
    if (lastSpace > room * 0.6) body = body.slice(0, lastSpace);
    body = `${body.trimEnd()}...`;
  }
  return `${body}${tail}`;
}

const CATEGORY_TAGS = {
  'Water Purifiers': ['ROPurifier', 'WaterPurifier', 'HealthyFamily'],
  Dispensers: ['WaterDispenser', 'HotAndCold', 'OfficeEssentials'],
  Pumps: ['WaterPump', 'HomePlumbing', 'PumpSet'],
  Filters: ['WaterFilter', 'FilterReplacement', 'CleanWater'],
  Spares: ['PurifierSpares', 'FilterReplacement', 'ServiceParts'],
};

const CATEGORY_HOOKS = {
  'Water Purifiers': 'Clean, safe water straight from your kitchen tap.',
  Dispensers: 'Hot, cold or normal water, ready whenever you are.',
  Pumps: 'Steady water flow for your home, every single day.',
  Filters: 'Fresh filters make a real difference to every glass.',
  Spares: 'The right spare part keeps your purifier running like new.',
};

// Deterministic fallback. Same product in, same text out.
export function templateCaption(product) {
  const hook = CATEGORY_HOOKS[product.category] || 'Better water for a healthier home.';
  const detail = String(product.description || '').trim();
  const lines = [
    hook,
    '',
    `Meet the ${product.name}.`,
    detail ? `- ${detail}` : null,
    '- Built for everyday use in Indian homes.',
    '- Easy to order and easy to maintain.',
    '',
    'Download our app to see the full range and order today.',
  ].filter((l) => l !== null);
  const tags = normaliseHashtags([
    ...(CATEGORY_TAGS[product.category] || []),
    'AquaNova',
    'WaterPurifier',
    'PureWater',
    'HealthyLiving',
    'CleanWater',
    'SafeDrinkingWater',
    'HomeEssentials',
    'IndianHomes',
    'KitchenEssentials',
  ]);
  return { caption: stripLongDashes(lines.join('\n')), hashtags: tags };
}

// Parses JSON that may be wrapped in markdown fences or surrounded by chatter.
export function parseJsonLoose(text) {
  const raw = String(text ?? '').trim();
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start === -1 || end <= start) throw new Error('No JSON object found in model output');
    return JSON.parse(raw.slice(start, end + 1));
  }
}

// Validates and cleans a model answer. Throws when it is unusable so the next provider is tried.
export function cleanModelAnswer(answer) {
  if (!answer || typeof answer.caption !== 'string' || !answer.caption.trim()) {
    throw new Error('Model answer has no caption');
  }
  const hashtags = normaliseHashtags(answer.hashtags);
  if (hashtags.length < 3) throw new Error('Model answer has too few hashtags');
  // Hashtags belong in their own block, so drop any the model left inside the caption.
  const caption = stripLongDashes(answer.caption)
    .replace(/(^|\s)#[\p{L}\p{N}_]+/gu, '$1')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!caption) throw new Error('Caption empty after cleaning');
  return { caption, hashtags };
}

export function buildLlmPrompt(product) {
  // The price is left out on purpose so the model cannot make price claims.
  return [
    'Write an Instagram post for an Indian e-commerce water purifier brand.',
    `Product: ${product.name}`,
    `Category: ${product.category}`,
    `Details: ${product.description}`,
    '',
    'Rules:',
    '- Friendly, warm Indian-market marketing tone. Simple English.',
    '- Start with one short hook line.',
    '- Then 2 or 3 short benefit lines based only on the details above. Do not invent certifications or numbers.',
    '- End with a call to action to download the app and order.',
    '- Do not mention any price, discount or offer.',
    '- Do not put hashtags inside the caption. Do not use long dashes.',
    '- You may use a few emojis.',
    '- Give 5 relevant hashtags.',
    '',
    'Reply with JSON only, in exactly this shape: {"caption": string, "hashtags": string[]}',
  ].join('\n');
}

// ---------- providers ----------

async function postJson(url, { headers = {}, body, timeoutMs = 30000 }) {
  const res = await withRetry('caption request', async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status === 429 || response.status >= 500) {
      await response.body?.cancel();
      throw new Error(`HTTP ${response.status} from caption provider`);
    }
    return response;
  }, { attempts: 4, baseMs: 4000 });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

async function askGroq(prompt) {
  const key = env('GROQ_API_KEY');
  if (!key) throw new Error('GROQ_API_KEY not set');
  const json = await postJson('https://api.groq.com/openai/v1/chat/completions', {
    headers: { Authorization: `Bearer ${key}` },
    body: {
      model: env('GROQ_MODEL', 'llama-3.3-70b-versatile'),
      messages: [
        { role: 'system', content: 'You are a social media copywriter. You reply with valid JSON only.' },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.8,
    },
  });
  return json.choices?.[0]?.message?.content;
}

async function askGemini(prompt) {
  const key = env('GEMINI_API_KEY');
  if (!key) throw new Error('GEMINI_API_KEY not set');
  const model = env('GEMINI_MODEL', 'gemini-3.5-flash-lite');
  const json = await postJson(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    headers: { 'x-goog-api-key': key }, // header instead of ?key= so the key never shows in logs
    body: {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.8 },
    },
  });
  return json.candidates?.[0]?.content?.parts?.map((p) => p.text).join('');
}

// Returns { caption, hashtags, source } where source is "groq", "gemini" or "template".
export async function generatePost(product, { providers } = {}) {
  const prompt = buildLlmPrompt(product);
  const chain = providers || [
    ['groq', askGroq],
    ['gemini', askGemini],
  ];
  for (const [name, ask] of chain) {
    try {
      const answer = cleanModelAnswer(parseJsonLoose(await ask(prompt)));
      log('caption', `generated with ${name}`);
      return { ...answer, source: name };
    } catch (err) {
      log('caption', `${name} unavailable: ${err.message}`);
    }
  }
  log('caption', 'using the built-in template');
  return { ...templateCaption(product), source: 'template' };
}
