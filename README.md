# AquaNova Store (Califnco Round 1)

E-commerce water purifier system: an Android app for Customers and Dealers, a web Admin panel on Vercel, and a daily AI Instagram poster. Everything runs on free tiers.

| Folder | What it is |
| --- | --- |
| `app/` | Expo (React Native, TypeScript) Android app. Customer and Dealer roles. |
| `admin/` | Vite + React admin panel, plus `api/notify.ts` (Vercel function that sends push, email and SMS). |
| `automation/` | Daily Instagram workflow (Node script on a GitHub Actions cron) and the WAHA WhatsApp Status bonus script. |
| `tools/` | One-off scripts: generate product images, seed Firestore, create the admin user. |
| `data/products.json` | 60 products across 5 categories. |
| `data/catalog/` | 55 AI-generated catalog JPEGs, using studio product photo prompts based on each item's `visual` description. |
| `firestore.rules` | Security rules. |
| `ARCHITECTURE.md` | Data model and API contract shared by all parts. |

## Setup order (do it in this order, each step feeds the next)

1. **Firebase** (Spark plan): create a project, enable Email/Password sign in, create Firestore (production mode), then paste `firestore.rules` into the Rules tab. Add an Android app with package name `com.califnco.aquanova` and save its `google-services.json` into `app/`. Generate a service account key (Project settings, Service accounts) and save it as `tools/serviceAccount.json`.
2. **Cloudinary**: create a free account and an unsigned upload preset. Turn off "Strict transformations" in security settings, or Instagram cannot fetch the resized JPEG.
3. **Razorpay**: copy the Test Mode key ID and secret into Vercel as `RAZORPAY_TEST_KEY_ID` and `RAZORPAY_TEST_KEY_SECRET`. Set automatic capture in the test dashboard. The app configuration only takes the public test key ID.
4. **EmailJS** (see `admin/EMAILJS_TEMPLATE.md`) and **TextBee** (install its app on an Android phone, copy the API key and device id).
5. **Seed the data** (needs steps 1 and 2):
   ```
   cd tools && npm install
   node generate-images.mjs      # AI product images, resumable. Check them by eye afterwards.
   node seed.mjs                 # products + wholesale prices into Firestore
   node create-admin.mjs you@example.com StrongPassword123 "Your Name"
   ```
6. **Deploy the admin panel**: import the repo on Vercel with root directory `admin`. Set the env vars in `admin/.env.example` and `NODE_OPTIONS=--experimental-require-module` so the Firebase Admin dependencies can load in the Node runtime. Note the live URL.
7. **Build the APK** after Firebase and Vercel are ready. In GitHub Actions, add the app's public Firebase settings as repository variables using the names in `.github/workflows/android-apk.yml` and store the Android config as the `GOOGLE_SERVICES_JSON` secret. Run **Android APK** and download `AquaNova-Android`. For a local build with Android Studio, fill in `app/.env`, run `npx expo prebuild --platform android --no-install` from `app/` and run `gradlew :app:assembleRelease` from `app/android/`. Upload the APK to Google Drive with "Anyone with the link can view".
8. **Instagram automation**: follow `automation/README.md` (Meta app, long-lived token, GitHub secrets). Run `node post-daily.mjs --dry-run` locally first, then trigger the workflow from the Actions tab for the recording.
9. **Bonus**: WhatsApp Status with WAHA, see `automation/README.md`.

## Screen recording script (mandatory, one continuous take)

1. Phone: sign in as a customer, add two items, and place a cash-on-delivery order. With Razorpay test credentials configured, use test card `4111 1111 1111 1111` to demonstrate the payment flow.
2. Laptop: the admin panel is open on Orders. The new row appears by itself and flashes. Change its status to "shipped".
3. Show the phone receiving the push notification, then open the Firestore console on the `orders` document and show the same data and the new status.
4. Separate short clip: dealer account (approve it in the admin panel first), show wholesale prices and a bulk order.

## Know your code (they evaluate that you understand it)

- **Why are wholesale prices in a separate collection?** Firestore security rules work per document, not per field. A `wholesalePrice` field on the product would be readable by every customer. The `wholesale/{id}` collection is readable only by approved dealers and admins.
- **Why can a user not make themselves admin?** The `users` update rule forbids changing `role` and `dealerStatus` from the client. Only admins (checked through their own `users` document) can, and admins are created with the Admin SDK in `tools/create-admin.mjs`.
- **Why a Vercel function for notifications?** Firebase Cloud Functions need the paid Blaze plan, and EmailJS and TextBee keys must not ship inside an APK. `api/notify.ts` verifies the caller's Firebase ID token, checks they are allowed, then sends push (FCM), email and SMS independently.
- **How does the dealer see approval instantly?** `AuthContext` listens to `users/{uid}` with `onSnapshot`, so when the admin flips `dealerStatus` the app switches from the waiting screen to the shop without a restart.
- **Why Expo with the Firebase JS SDK?** It avoids native Firebase modules. FCM only needs the native token from `expo-notifications` and `google-services.json`.
- **Why Razorpay in a WebView?** It runs Razorpay Standard Checkout. The Vercel API computes retail or wholesale prices from Firestore and creates a Razorpay test order. The API verifies the payment signature and captured amount before it records a paid order.
- **Why GitHub Actions instead of n8n?** It is free, runs with no machine switched on, and the whole workflow is readable code (`automation/post-daily.mjs`).

## Known limits (be upfront about these)

- Cash-on-delivery totals are computed in the app. Razorpay orders use prices from the catalog on the server.
- Referral codes are stored and shown but not validated or rewarded.
- Nominatim (OpenStreetMap) has a fair-use rate limit, fine for a demo.
- The installed Android APK, production Vercel panel, and Firestore were tested together for COD checkout, service booking, and push delivery. Dealer approval and wholesale prices were verified in the Android and web interfaces.
- Live test payments, EmailJS, TextBee, and Instagram publishing require their provider credentials. The GitHub Actions dry run verified a Gemini caption and a public AI-generated JPEG.
- Pollinations requires `POLLINATIONS_API_KEY`; an alternative is a configured Hugging Face image endpoint. Check the WAHA Swagger page for image-status support on the selected engine and edition.
