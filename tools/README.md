# Catalog and Firebase setup scripts

These Node.js scripts seed the Firestore catalog, create an admin account and optionally generate product images.

## What you need first

- Node 20 or newer.
- A Firebase project with Firestore and Authentication (Email/Password) enabled.
- A Firebase service account key: Firebase console, Project settings, Service accounts, Generate new private key. Save it as `tools/serviceAccount.json` (git-ignored). Alternatively put the whole JSON on one line in `FIREBASE_SERVICE_ACCOUNT`, or set `GOOGLE_APPLICATION_CREDENTIALS` to a file path.
- For new images, an unsigned Cloudinary upload preset and either a Hugging Face or a Pollinations API key.

Copy `.env.example` to `.env` and fill it in. The scripts load `tools/.env` by themselves.

## Run the setup scripts

```bash
cd tools
npm ci

# 1. Offline check (no network, no credentials)
npm test

# 2. See the prompts without generating anything
node generate-images.mjs --dry-run --limit 3

# 3. Optional: generate missing images and upload them to Cloudinary
node generate-images.mjs

# 4. Seed Firestore (products and wholesale prices). Re-run any time.
node seed.mjs

# 5. Create the admin account for the web admin panel
node create-admin.mjs admin@example.com 'a-strong-password' "Store Admin"
```

The seed script uses the image URLs already in `data/images.json`. You can run it again after generating images to update the catalog.

## Script reference

| Script | Needs | Notes |
| --- | --- | --- |
| `generate-images.mjs` | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`, and either `HF_TOKEN` or `POLLINATIONS_API_KEY` | Writes `../data/images.json` after every product. Skips ids already present. |
| `seed.mjs` | Firebase Admin credentials | Idempotent. Keeps existing `stock` and `lastPostedAt`. `--reset-stock` overwrites stock. |
| `create-admin.mjs` | Firebase Admin credentials | Reuses the user if the email exists and updates the password. |

### generate-images.mjs flags

- `--only <id>` process one product (skips it if it already has an image)
- `--regen <id>` force a new image for one product
- `--limit <n>` stop after n new images
- `--provider pollinations|hf` default is Pollinations, or Hugging Face when `HF_TOKEN` is set
- `--dry-run` print prompts only

It waits about 3 seconds between products and retries each image up to 3 times. A product that still fails is reported at the end and the script exits with code 1. Run the same command again to retry only the missing ones.

The Hugging Face URL may change over time. Override it with `HF_IMAGE_URL` instead of editing code.

### Cloudinary unsigned preset

1. Cloudinary console, Settings, Upload, Upload presets, Add upload preset.
2. Signing mode: **Unsigned**.
3. Leave Folder empty and allow custom public IDs. The scripts send `public_id` such as `purifier/<id>` themselves.
4. Save and copy the preset name into `CLOUDINARY_UPLOAD_PRESET`. The cloud name is on the dashboard.

## Data written

- `products/{id}`: `name, category, description, mrp, image, stock, sortIndex`
- `wholesale/{id}`: `price` (72 percent of MRP, rounded to the nearest 10 rupees)
- `users/{uid}`: the admin profile with `role: "admin"`, `dealerStatus: "none"`, `referralCode: "ADMIN0"`

The product id is the slug of the name, for example `aquanova-pure-ro-water-purifier-7l`.
