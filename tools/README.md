# tools

One-off scripts, run from your laptop. Plain Node 20+ ES modules. The only dependency is `firebase-admin`.

## What you need first

- Node 20 or newer.
- A Firebase project with Firestore and Authentication (Email/Password) enabled.
- A Firebase service account key: Firebase console, Project settings, Service accounts, Generate new private key. Save it as `tools/serviceAccount.json` (git-ignored). Alternatively put the whole JSON on one line in `FIREBASE_SERVICE_ACCOUNT`, or set `GOOGLE_APPLICATION_CREDENTIALS` to a file path.
- A Cloudinary account with an unsigned upload preset (see below).

Copy `.env.example` to `.env` and fill it in. The scripts load `tools/.env` by themselves.

## Order to run things

```bash
cd tools
npm install

# 1. Offline check (no network, no credentials)
npm test

# 2. See the prompts without generating anything
node generate-images.mjs --dry-run --limit 3

# 3. Generate images and upload them to Cloudinary (resumable)
node generate-images.mjs

# 4. Seed Firestore (products and wholesale prices). Re-run any time.
node seed.mjs

# 5. Create the admin account for the web admin panel
node create-admin.mjs admin@example.com 'a-strong-password' "Store Admin"
```

If you run step 4 before step 3, products get an empty `image`. Run step 3 and then step 4 again, the images are filled in and nothing else is lost.

## Script reference

| Script | Needs | Notes |
| --- | --- | --- |
| `generate-images.mjs` | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`; optional `HF_TOKEN`, `HF_IMAGE_URL` | Writes `../data/images.json` after every product. Skips ids already present. |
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
3. Turn **Overwrite** on (needed for `--regen`, and for repeat uploads of the same public id).
4. Leave Folder empty. The scripts send `public_id` such as `purifier/<id>` themselves.
5. Save and copy the preset name into `CLOUDINARY_UPLOAD_PRESET`. The cloud name is on the dashboard.

## Data written

- `products/{id}`: `name, category, description, mrp, image, stock, sortIndex`
- `wholesale/{id}`: `price` (72 percent of MRP, rounded to the nearest 10 rupees)
- `users/{uid}`: the admin profile with `role: "admin"`, `dealerStatus: "none"`, `referralCode: "ADMIN0"`

The product id is the slug of the name, for example `aquanova-pure-ro-water-purifier-7l`.
