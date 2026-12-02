// Seeds products/{id} and wholesale/{id}. Safe to run many times.
//   - uses set(..., { merge: true }) so fields it does not own (lastPostedAt) are never wiped
//   - keeps an existing stock value and an existing image unless told otherwise
//
// Usage: node seed.mjs [--reset-stock] [--dry-run]
import { initAdmin, loadProducts, loadImages, stockFor, wholesalePrice } from './lib.mjs';

const BATCH_PRODUCTS = 200; // 2 writes per product, so 400 writes per batch (limit is 500)

async function main() {
  const resetStock = process.argv.includes('--reset-stock');
  const dryRun = process.argv.includes('--dry-run');
  const products = loadProducts();
  const images = loadImages();

  if (dryRun) {
    const withImage = products.filter((p) => images[p.id]).length;
    console.log(`Dry run: would write ${products.length} products and ${products.length} wholesale docs (${withImage} with images)`);
    return;
  }

  const { db } = await initAdmin();
  const existingSnaps = await db.getAll(...products.map((p) => db.collection('products').doc(p.id)));
  const existing = new Map(existingSnaps.filter((s) => s.exists).map((s) => [s.id, s.data()]));

  let created = 0;
  let updated = 0;
  let withImage = 0;
  let keptStock = 0;

  for (let start = 0; start < products.length; start += BATCH_PRODUCTS) {
    const batch = db.batch();
    for (const p of products.slice(start, start + BATCH_PRODUCTS)) {
      const old = existing.get(p.id);
      const data = {
        name: p.name,
        category: p.category,
        description: p.desc,
        mrp: p.mrp,
        sortIndex: p.sortIndex,
      };
      // Image: prefer images.json, otherwise keep what is already stored, otherwise empty string.
      data.image = images[p.id] || old?.image || '';
      // Stock: do not overwrite numbers the admin may have edited.
      if (old && typeof old.stock === 'number' && !resetStock) keptStock++;
      else data.stock = stockFor(p.sortIndex);

      if (data.image) withImage++;
      if (old) updated++;
      else created++;

      batch.set(db.collection('products').doc(p.id), data, { merge: true });
      batch.set(db.collection('wholesale').doc(p.id), { price: wholesalePrice(p.mrp) }, { merge: true });
    }
    await batch.commit();
  }

  console.log('Seed complete');
  console.log(`  products written : ${products.length} (${created} new, ${updated} updated)`);
  console.log(`  wholesale written: ${products.length}`);
  console.log(`  with image       : ${withImage}/${products.length}`);
  console.log(`  stock kept       : ${keptStock} (use --reset-stock to overwrite)`);
  if (withImage < products.length) {
    console.log('  Note: some products have no image yet. Run generate-images.mjs, then seed.mjs again.');
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
