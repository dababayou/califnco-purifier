// Cloudinary upload (unsigned preset) and Instagram-ready delivery URL.
import { requireEnv } from './env.mjs';

// yyyymmdd in UTC
export function dateStamp(date = new Date()) {
  return date.toISOString().slice(0, 10).replace(/-/g, '');
}

export function socialPublicId(productId, date = new Date()) {
  return `social/${productId}-${dateStamp(date)}`;
}

// Instagram needs a public JPEG, at most 8 MB. The transformation converts any upload to a
// 1080x1080 JPEG on the fly.
export function buildDeliveryUrl(cloudName, publicId) {
  return `https://res.cloudinary.com/${cloudName}/image/upload/f_jpg,q_auto:good,w_1080,h_1080,c_fill/${publicId}.jpg`;
}

export async function uploadImage({ buffer, contentType, publicId }) {
  const [cloud, preset] = requireEnv('CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_UPLOAD_PRESET');
  const form = new FormData();
  const ext = (contentType.split('/')[1] || 'jpg').split('+')[0];
  form.append('file', new Blob([buffer], { type: contentType }), `${publicId.split('/').pop()}.${ext}`);
  form.append('upload_preset', preset);
  form.append('public_id', publicId);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(120000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.public_id) {
    throw new Error(`Cloudinary upload failed (HTTP ${res.status}): ${json.error?.message || 'unknown error'}`);
  }
  return {
    publicId: json.public_id, // use the id Cloudinary returns, a preset may add a folder
    deliveryUrl: buildDeliveryUrl(cloud, json.public_id),
    originalUrl: json.secure_url,
  };
}

// Instagram fetches the URL itself. Check now that it is reachable and really a JPEG, so a
// blocked transformation (for example "strict transformations") fails here with a clear message.
export async function verifyDeliveryUrl(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  const type = res.headers.get('content-type') || '';
  if (!res.ok) {
    throw new Error(
      `Delivery URL returned HTTP ${res.status}. If it is 401 or 400, turn off "Strict transformations" in Cloudinary settings. ${url}`
    );
  }
  if (!type.startsWith('image/jpeg')) throw new Error(`Delivery URL is "${type}", expected image/jpeg`);
  const size = (await res.arrayBuffer()).byteLength;
  if (size > 8 * 1024 * 1024) throw new Error(`Image is ${size} bytes, Instagram allows 8 MB`);
  return size;
}
