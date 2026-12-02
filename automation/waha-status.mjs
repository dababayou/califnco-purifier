// Posts the latest Instagram post as a WhatsApp Status through a local WAHA container.
// Run on your own machine next to WAHA:  node waha-status.mjs [--force]
//
// IMPORTANT: WAHA endpoints differ between versions and engines. Confirm the exact path and body
// in the WAHA Swagger UI at the WAHA_URL root (for example http://localhost:3000) before relying
// on this script. The path can be overridden with WAHA_STATUS_PATH without editing the code.
// Image and video status may also need a WAHA edition that supports them.
import { env, log } from './lib/env.mjs';
import { initFirebase, latestSocialPost } from './lib/firebase.mjs';

async function main() {
  const force = process.argv.includes('--force');
  const wahaUrl = env('WAHA_URL', 'http://localhost:3000').replace(/\/+$/, '');
  const session = env('WAHA_SESSION', 'default');
  const statusPath = env('WAHA_STATUS_PATH', `/api/${session}/status/image`);

  const { db } = await initFirebase();
  const post = await latestSocialPost(db);
  if (!post) throw new Error('No socialPosts found. Run post-daily.mjs first.');
  log('waha', `latest post: ${post.productName} (${post.id})`);
  if (post.waStatus === 'sent' && !force) {
    log('waha', 'already sent as a Status, use --force to send again');
    return;
  }

  const headers = { 'Content-Type': 'application/json' };
  if (env('WAHA_API_KEY')) headers['X-Api-Key'] = env('WAHA_API_KEY');
  const body = {
    file: { mimetype: 'image/jpeg', url: post.imageUrl, filename: 'product.jpg' },
    caption: `${post.caption}\n\n${(post.hashtags || []).join(' ')}`,
  };

  let error = null;
  try {
    const res = await fetch(`${wahaUrl}${statusPath}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90000),
    });
    const text = await res.text();
    if (!res.ok) error = `HTTP ${res.status}: ${text.slice(0, 300)}`;
  } catch (err) {
    error = err.message;
  }

  await post.ref.update({ waStatus: error ? 'failed' : 'sent' });
  if (error) {
    throw new Error(`WAHA request to ${statusPath} failed: ${error}. Check the path and body in the WAHA Swagger UI.`);
  }
  log('waha', `Status sent, socialPosts/${post.id}.waStatus = sent`);
}

main().catch((err) => {
  console.error(`[error] ${err.message}`);
  process.exit(1);
});
