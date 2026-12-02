// Instagram Graph API content publishing: create container, wait until FINISHED, publish.
import { env, requireEnv, log, sleep } from './env.mjs';

function graphBase() {
  return `${env('GRAPH_HOST', 'https://graph.facebook.com')}/${env('GRAPH_VERSION', 'v25.0')}`;
}

// Builds a readable message from a Graph API error body.
export function formatGraphError(status, body) {
  const e = body && body.error;
  if (!e) return `HTTP ${status}: ${JSON.stringify(body).slice(0, 300)}`;
  const parts = [`${e.message || 'Unknown error'}`];
  if (e.type) parts.push(`type=${e.type}`);
  if (e.code !== undefined) parts.push(`code=${e.code}`);
  if (e.error_subcode !== undefined) parts.push(`subcode=${e.error_subcode}`);
  if (e.error_user_msg) parts.push(`user_msg=${e.error_user_msg}`);
  if (e.fbtrace_id) parts.push(`trace=${e.fbtrace_id}`);
  return `HTTP ${status}: ${parts.join(' | ')}`;
}

async function graphRequest(method, pathname, params, fetchFn = fetch) {
  const token = env('IG_ACCESS_TOKEN');
  let res;
  if (method === 'POST') {
    // Token in the body so it never appears in a URL or a log line.
    res = await fetchFn(`${graphBase()}${pathname}`, {
      method,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...params, access_token: token }),
      signal: AbortSignal.timeout(60000),
    });
  } else {
    const qs = new URLSearchParams({ ...params, access_token: token });
    res = await fetchFn(`${graphBase()}${pathname}?${qs}`, { signal: AbortSignal.timeout(60000) });
  }
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = { raw: text };
  }
  if (!res.ok || body.error) {
    throw new Error(`Instagram Graph API ${method} ${pathname} failed. ${formatGraphError(res.status, body)}`);
  }
  return body;
}

export async function createContainer({ imageUrl, caption }, fetchFn = fetch) {
  const [igUserId] = requireEnv('IG_USER_ID');
  requireEnv('IG_ACCESS_TOKEN');
  const body = await graphRequest('POST', `/${igUserId}/media`, { image_url: imageUrl, caption }, fetchFn);
  if (!body.id) throw new Error('Graph API did not return a container id');
  return body.id;
}

// Polls until the container is FINISHED. Fails clearly on ERROR or EXPIRED, or on timeout.
export async function waitForContainer(
  containerId,
  { intervalMs = 3000, timeoutMs = 120000, fetchFn = fetch, sleepFn = sleep } = {}
) {
  const maxPolls = Math.max(1, Math.ceil(timeoutMs / intervalMs));
  let last = 'UNKNOWN';
  for (let i = 1; i <= maxPolls; i++) {
    const body = await graphRequest('GET', `/${containerId}`, { fields: 'status_code,status' }, fetchFn);
    last = body.status_code || 'UNKNOWN';
    log('instagram', `container ${containerId} status ${last} (poll ${i}/${maxPolls})`);
    if (last === 'FINISHED') return;
    if (last === 'ERROR' || last === 'EXPIRED') {
      throw new Error(`Instagram container ${last}${body.status ? `: ${body.status}` : ''}`);
    }
    await sleepFn(intervalMs);
  }
  throw new Error(`Instagram container not FINISHED after ${Math.round(timeoutMs / 1000)}s (last status ${last})`);
}

export async function publishContainer(containerId, fetchFn = fetch) {
  const [igUserId] = requireEnv('IG_USER_ID');
  const body = await graphRequest('POST', `/${igUserId}/media_publish`, { creation_id: containerId }, fetchFn);
  if (!body.id) throw new Error('Graph API did not return a media id');
  return body.id;
}

// Full flow. Returns the published media id.
export async function publishPhoto({ imageUrl, caption }) {
  log('instagram', 'creating media container');
  const containerId = await createContainer({ imageUrl, caption });
  log('instagram', `container ${containerId} created, waiting for processing`);
  await waitForContainer(containerId);
  log('instagram', 'publishing');
  const mediaId = await publishContainer(containerId);
  log('instagram', `published media ${mediaId}`);
  return mediaId;
}
