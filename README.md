# AquaNova Store

A water purifier store with an Expo Android app, a React admin panel on Vercel, and scheduled Instagram publishing.

## Live demo

| Deliverable | Link |
| --- | --- |
| Android APK | [Download AquaNova Store 1.0.0](https://github.com/dababayou/califnco-purifier/releases/download/v1.0.0/AquaNova-Store-1.0.0.apk) |
| Admin panel | [Open AquaNova Admin](https://califnco-purifier-admin.vercel.app) |
| Customer and admin demo | [Watch COD checkout, live order updates, FCM and Firestore](https://califnco-purifier-admin.vercel.app/demo/AquaNova-Android-Admin-Firestore.mp4) |
| Dealer demo | [Watch dealer approval and wholesale pricing](https://califnco-purifier-admin.vercel.app/demo/AquaNova-Dealer-Approval.mp4) |
| Instagram demo | [Watch the workflow publish a live post](https://califnco-purifier-admin.vercel.app/demo/AquaNova-Instagram-Live.mp4) · [Published post](https://www.instagram.com/p/DgdKnNUiS0F/) · [Workflow run](https://github.com/dababayou/califnco-purifier/actions/runs/46936039249) |

## Architecture

- `app/` contains the Expo and TypeScript Android app. Customers and dealers can shop, check out, manage delivery addresses and book service. Dealer approval controls access to wholesale pricing through Firestore rules.
- `admin/` contains the Vite and React panel for live orders, dealer approvals and the service desk. Its Vercel functions handle FCM notifications and Razorpay test checkout, and can send email and SMS when configured.
- `automation/` contains the daily Instagram workflow and an optional WAHA WhatsApp Status script. The live Instagram run generated a caption and hashtags with Gemini and published a pre-generated AI catalog photo. Each publication is recorded in Firestore.
- `tools/`, `data/` and `firestore.rules` provide setup scripts, the product catalog and access controls.

The Android and web deployments were tested together for COD orders, FCM delivery, dealer approval, and service booking. Razorpay test checkout, EmailJS, and TextBee require their own credentials.

## Set up your own deployment

Use Node.js 24. A local Android build also requires JDK 21 and the Android SDK.

1. Enable Email/Password sign-in and Firestore in a Firebase project and deploy [`firestore.rules`](firestore.rules). Register `com.califnco.aquanova` as an Android app and save its `google-services.json` in `app/` for local builds.
2. From `tools/`, run `npm ci`, `node seed.mjs`, and `node create-admin.mjs admin@example.com '<password>' 'Store Admin'`. See the [setup scripts guide](tools/README.md) for Firebase Admin credentials and optional image generation.
3. Import the repository into Vercel with `admin` as the root directory. Use [the admin environment template](admin/.env.example) and set `NODE_OPTIONS=--experimental-require-module`. See the [EmailJS template](admin/EMAILJS_TEMPLATE.md) if you enable email.
4. For the [Android APK workflow](.github/workflows/android-apk.yml), configure the repository variables listed in the workflow and a `GOOGLE_SERVICES_JSON` secret. For a local build, follow [the app environment template](app/.env.example), then run `npm ci` and `npx expo prebuild --platform android --no-install` in `app/`. Run `./gradlew :app:assembleRelease` from `app/android/` on macOS or Linux, or `.\gradlew.bat :app:assembleRelease` on Windows.
5. Follow the [automation setup guide](automation/README.md) to configure Instagram, caption generation and optional fresh image generation.

See [Architecture](ARCHITECTURE.md) for the Firestore schema and API contracts. With dependencies installed, run `npm --prefix tools test`, `npm --prefix automation test`, and `npm --prefix admin run build` from the repository root.
