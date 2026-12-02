# automation

Two scripts in Node ES modules. The workflow uses Node 24.

- `post-daily.mjs`: picks a product, writes a caption, generates a lifestyle image and posts it to Instagram. Runs every day from GitHub Actions.
- `waha-status.mjs`: the WhatsApp Status bonus. Re-posts the latest Instagram post as a WhatsApp Status through a local WAHA container.

## Why GitHub Actions cron and not n8n

- Zero cost. No server, no paid n8n cloud plan.
- Runs without any machine being on. A self-hosted n8n needs a laptop or VPS that stays up.
- The workflow is code. A reviewer can read `.github/workflows/daily-instagram.yml` and `post-daily.mjs` in the repo, with history and diffs, instead of clicking through a visual editor or importing a JSON export.

## How a run works

1. Pick the product with the oldest `lastPostedAt` (never posted counts as oldest, ties go to the lowest `sortIndex`). `POST_PRODUCT_ID` forces one.
2. Caption and hashtags: Groq, then Gemini. A dry run can use a template to check the remaining steps.
3. Image: Hugging Face or Pollinations can generate a fresh scene for a Cloudinary upload and JPEG delivery. The workflow can also use the selected product's AI-generated catalog JPEG from `data/images.json`. Without an image provider and Cloudinary, it rotates through products that already have these images.
4. Publish with the Instagram Graph API: create container, poll `status_code` every 3 seconds (up to 2 minutes), then `media_publish`.
5. Write `socialPosts/{id}` and set `products/{id}.lastPostedAt`.

Any failure exits with a non-zero code, so the Action shows red. If Instagram succeeded but the Firestore write failed, the error says the post is live and gives the media id.

## One-time setup

### 1. Meta app and Instagram account

#### Unified Login

1. Connect a business portfolio you control to the Meta app. Open **Instagram → API setup with Unified login → Generate access tokens**.
2. Add the professional Instagram account as an Instagram Tester. Accept the invitation in Instagram's **Apps and websites → Tester Invites**, then generate a token. Give the app `instagram_basic` and `instagram_content_publish` for publishing.
3. Use `GET /me/assigned_instagram_accounts?fields=id,username` to find the numeric `IG_USER_ID`. Set `GRAPH_HOST=https://graph.facebook.com` and `GRAPH_VERSION=v27.0` for this setup. [Meta Unified Login guide](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started)

#### Facebook Login with a linked Page

1. The Instagram account must be a **Professional** account (Business or Creator). In the Instagram app: Settings, Account type and tools, Switch to professional account.
2. Link it to a Facebook Page: Facebook Page settings, Linked accounts, Instagram.
3. Go to developers.facebook.com, My Apps, Create app. Choose the Business type and add the **Instagram Graph API** product (use cases may be named differently as Meta changes the UI).
4. Open the Graph API Explorer, select your app, and generate a user token with these permissions: `instagram_basic`, `instagram_content_publish`, `pages_show_list`, `pages_read_engagement`. Log in with the Facebook user who manages the Page.
5. Find the Instagram user id: call `GET /me/accounts` to get the Page id, then `GET /{page-id}?fields=instagram_business_account`. The `id` inside it is `IG_USER_ID`.
6. While the app is in Development mode it works for the app admins and testers, which is enough for a take-home project. App Review is not needed for your own account.

### 2. Token renewal for Page-linked Facebook Login

The Explorer token lasts about an hour. Exchange it for a long-lived user token (about 60 days):

```
GET https://graph.facebook.com/v25.0/oauth/access_token
    ?grant_type=fb_exchange_token
    &client_id={app-id}
    &client_secret={app-secret}
    &fb_exchange_token={short-lived-token}
```

Two ways to keep it working:

- **Page token (recommended).** Call `GET /me/accounts?access_token={long-lived-user-token}`. The Page access token returned for your Page is derived from a long-lived user token and does not expire. Use it as `IG_ACCESS_TOKEN`. You can check it in the Access Token Debugger.
- **Long-lived user token.** It expires after 60 days. Before then, repeat the exchange above with the current long-lived token to get a fresh one, and update the `IG_ACCESS_TOKEN` secret. Put a reminder in your calendar around day 50.

If you use an Instagram Login token instead (host `graph.instagram.com`), set `GRAPH_HOST=https://graph.instagram.com`. Those tokens are refreshed with `GET /refresh_access_token?grant_type=ig_refresh_token&access_token=...`.

`GRAPH_VERSION` defaults to `v25.0`. Newer versions such as `v26.0` can be set through the secret or env var.

### 3. Cloudinary unsigned preset

1. Cloudinary console, Settings, Upload, Upload presets, Add upload preset.
2. Signing mode **Unsigned**. Leave Folder empty and allow custom public IDs. The script supplies the public ID.
3. Copy the preset name and your cloud name.
4. Settings, Security: keep **Strict transformations** off, otherwise the `f_jpg,w_1080...` delivery URL is blocked and Instagram cannot fetch it. The script checks the URL before posting and tells you if this is the problem.

### 4. GitHub secrets

Repository, Settings, Secrets and variables, Actions, New repository secret.

| Secret | Required | What |
| --- | --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | yes | Whole service account JSON |
| `CLOUDINARY_CLOUD_NAME` | for fresh images | Cloudinary cloud name |
| `CLOUDINARY_UPLOAD_PRESET` | for fresh images | Unsigned preset name |
| `IG_USER_ID` | yes | Instagram business account id |
| `IG_ACCESS_TOKEN` | yes | Token for the selected Meta login setup |
| `GROQ_API_KEY` | one caption provider | Key from console.groq.com |
| `GROQ_MODEL` | no | Default `llama-3.3-70b-versatile` |
| `GEMINI_API_KEY` | one caption provider | Gemini API key |
| `POLLINATIONS_API_KEY` | one image provider | Key from enter.pollinations.ai |
| `HF_TOKEN` | one image provider | Fine-grained token with permission to call Inference Providers |
| `GRAPH_VERSION` | no | Default `v25.0` |

Empty or missing optional secrets are fine, the script treats an empty value as unset.

Set `GRAPH_HOST`, `POLLINATIONS_MODEL`, or `HF_IMAGE_URL` as GitHub Actions repository variables if overriding the defaults.

## Running it

### Locally (dry run)

```bash
cd automation
npm install
npm test                      # offline checks
cp .env.example .env          # fill it in
node post-daily.mjs --dry-run # caption and public JPEG check, no post or Firestore write
```

Without `FIREBASE_SERVICE_ACCOUNT` a dry run falls back to `data/products.json` to pick a product.

### From GitHub, for the screen recording

1. Push the repo with the secrets set.
2. Actions tab, **Daily Instagram post**, **Run workflow**.
3. Tick **Dry run** for a safe rehearsal, or leave it unticked to publish for real.
4. Open the run to show the step logs (`[pick]`, `[caption]`, `[image]`, `[cloudinary]`, `[instagram]`, `[firestore]`), then show the new post on Instagram and the new `socialPosts` document.

To post a specific product, run the script locally with `POST_PRODUCT_ID=<product id>`.

The schedule is `30 3 * * *` UTC, which is 09:00 IST.

### Caveat: scheduled workflows can be disabled

GitHub disables scheduled workflows in a repository after 60 days without repository activity. If posts stop, open the Actions tab and re-enable the workflow, or push any commit. A manual run also works.

## WhatsApp Status with WAHA (bonus)

This runs on your own machine, not on GitHub, because WAHA needs a linked WhatsApp session.

1. `cd automation/waha`, `cp .env.example .env` and set `WAHA_API_KEY` and the dashboard password.
2. `docker compose up -d`
3. Open `http://localhost:3000/dashboard`, start the session named `default`, and scan the QR code. In WhatsApp on the phone: Settings, Linked devices, Link a device. **Use a secondary number**, not your main one, because automation can get a number banned. The session is kept in the `waha_sessions` Docker volume, so you scan once.
4. Make sure `automation/.env` has `FIREBASE_SERVICE_ACCOUNT`, and `WAHA_API_KEY` if you set one.
5. `node waha-status.mjs`. It reads the latest `socialPosts` document, posts the image and caption as a Status, then sets `waStatus` to `sent` or `failed`. Use `--force` to resend.

**Confirm the endpoint first.** WAHA endpoints and request bodies differ between versions and engines. Open the Swagger UI at the WAHA root (`http://localhost:3000`) and check the Status section for the exact path and body. The script defaults to `POST /api/{WAHA_SESSION}/status/image` with `{ file: { mimetype, url, filename }, caption }`. If your version differs, set `WAHA_STATUS_PATH` (for example `/api/default/status/image`) or adjust the body in `waha-status.mjs`. Image Status may also be limited to certain WAHA editions or engines, so check the docs for the edition you run.

## Environment variables

| Script | Variables |
| --- | --- |
| `post-daily.mjs` | `FIREBASE_SERVICE_ACCOUNT`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`, `IG_USER_ID`, `IG_ACCESS_TOKEN`; optional `GROQ_API_KEY`, `GROQ_MODEL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `HF_TOKEN`, `HF_IMAGE_URL`, `GRAPH_VERSION`, `GRAPH_HOST`, `POST_PRODUCT_ID`, `DRY_RUN` |
| `waha-status.mjs` | `FIREBASE_SERVICE_ACCOUNT`; optional `WAHA_URL`, `WAHA_SESSION`, `WAHA_API_KEY`, `WAHA_STATUS_PATH` |

## Notes

- The image prompt uses the `visual` text from `data/products.json` (Firestore products do not store it). The workflow checks out the whole repo, so the file is available.
- Re-running on the same day for the same product reuses the same Cloudinary public id (`social/<id>-<yyyymmdd>`).
- Hugging Face serves FLUX.1-schnell through fal-ai. Set `HF_IMAGE_URL` only to use a compatible custom endpoint.
