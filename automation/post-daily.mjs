// Daily Instagram post. Run by GitHub Actions on a schedule (see .github/workflows/daily-instagram.yml).
//
//   node post-daily.mjs [--dry-run]     (or DRY_RUN=1)
//   POST_PRODUCT_ID=<id> forces a specific product.
//
// Steps: pick product, write caption, generate image, publish to Instagram, record in Firestore.
// Any failure exits with a non-zero code so the GitHub Action turns red.
import { env, log, requireEnv } from './lib/env.mjs';
import { generatePost, buildFinalText } from './lib/ai.mjs';
import { generateSceneImage, loadCatalogImageUrls } from './lib/image.mjs';
import { uploadImage, socialPublicId, verifyDeliveryUrl } from './lib/cloudinary.mjs';
import { publishPhoto } from './lib/instagram.mjs';
import { hasCredentials, initFirebase, loadProducts, loadLocalProducts, pickProduct, recordPost } from './lib/firebase.mjs';

const dryRun = process.argv.includes('--dry-run') || ['1', 'true'].includes(env('DRY_RUN').toLowerCase());

async function main() {
  log('start', dryRun ? 'DRY RUN: nothing will be published or saved' : 'live run');
  if (!dryRun) {
    requireEnv('IG_USER_ID', 'IG_ACCESS_TOKEN');
    if (!env('GROQ_API_KEY') && !env('GEMINI_API_KEY')) {
      throw new Error('Set GROQ_API_KEY or GEMINI_API_KEY for a live AI-generated post');
    }
  }

  // a. pick the product
  let firebase = null;
  let products;
  if (hasCredentials()) {
    firebase = await initFirebase();
    products = await loadProducts(firebase.db);
  } else if (dryRun) {
    log('pick', 'no FIREBASE_SERVICE_ACCOUNT, dry run falls back to data/products.json');
    products = loadLocalProducts();
  } else {
    throw new Error('Missing required environment variable: FIREBASE_SERVICE_ACCOUNT');
  }
  const forcedId = env('POST_PRODUCT_ID');
  const catalogImages = loadCatalogImageUrls();
  const generateFresh = Boolean(
    env('CLOUDINARY_CLOUD_NAME') && env('CLOUDINARY_UPLOAD_PRESET')
      && (env('HF_TOKEN') || env('POLLINATIONS_API_KEY')),
  );
  const eligibleProducts = generateFresh || forcedId ? products : products.filter((p) => catalogImages[p.id]);
  const product = pickProduct(eligibleProducts, forcedId);
  log('pick', `${product.name} (${product.id})`);

  // b. caption and hashtags
  const post = await generatePost(product);
  if (!dryRun && post.source === 'template') {
    throw new Error('Caption providers failed. No Instagram post was published.');
  }
  const finalText = buildFinalText(post.caption, post.hashtags);
  log('caption', `source=${post.source}, ${finalText.length} characters`);

  // c. image
  let imageUrl;
  if (generateFresh) {
    try {
      const img = await generateSceneImage(product);
      const uploaded = await uploadImage({ ...img, publicId: socialPublicId(product.id) });
      const size = await verifyDeliveryUrl(uploaded.deliveryUrl);
      log('cloudinary', `uploaded ${uploaded.publicId} (${Math.round(size / 1024)} KB JPEG)`);
      imageUrl = uploaded.deliveryUrl;
    } catch (err) {
      if (!catalogImages[product.id]) throw err;
      log('image', `New image unavailable: ${err.message}`);
    }
  }
  if (!imageUrl) {
    imageUrl = catalogImages[product.id];
    if (!imageUrl) throw new Error('This product needs an AI catalog image or a configured image provider and Cloudinary');
    const size = await verifyDeliveryUrl(imageUrl);
    log('image', `Using the pre-generated AI catalog JPEG (${Math.round(size / 1024)} KB)`);
  }

  if (dryRun) {
    console.log('\n----- CAPTION -----\n' + post.caption);
    console.log('\n----- HASHTAGS -----\n' + post.hashtags.join(' '));
    console.log('\n----- IMAGE URL -----\n' + imageUrl + '\n');
    log('done', 'dry run finished, skipped publish and Firestore write');
    return;
  }

  // d. publish
  const igMediaId = await publishPhoto({ imageUrl, caption: finalText });

  // e. record
  try {
    await recordPost(firebase, {
      product,
      caption: post.caption,
      hashtags: post.hashtags,
      imageUrl,
      igMediaId,
    });
  } catch (err) {
    throw new Error(`Instagram post ${igMediaId} is LIVE but saving to Firestore failed: ${err.message}`);
  }
  log('done', `posted ${product.id} as Instagram media ${igMediaId}`);
}

main().catch((err) => {
  console.error(`[error] ${err.message}`);
  process.exit(1);
});
