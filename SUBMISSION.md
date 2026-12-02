# Submission form answers (draft)

Deadline is 3 December 2026 at 01:29 WIB (2 December at 11:59 PM IST).

Edit anything in square brackets so it matches what you actually built and ran.

**3. Mobile framework used**
React Native / Expo

**4. GitHub repository link (public)**
https://github.com/dababayou/califnco-purifier

**5. Android APK download link (Google Drive)**
[Add the Google Drive viewer link here after upload.]

Public APK download: https://github.com/dababayou/califnco-purifier/releases/download/v1.0.0/AquaNova-Store-1.0.0.apk

**6. App screen recording link**
https://califnco-purifier-admin.vercel.app/demo/AquaNova-Android-Admin-Firestore.mp4

The 40-second recording shows the Android COD checkout, the Vercel order appearing live, the matching Firestore order document, and push delivery confirmation during the status update.

Supplementary dealer approval recording: https://califnco-purifier-admin.vercel.app/demo/AquaNova-Dealer-Approval.mp4

**7. Admin panel URL (live Vercel link)**
https://califnco-purifier-admin.vercel.app

Add the demo admin credentials from your local `tools/.env.demo` in the private form notes if the form allows it.

**8. AI automation recording link**
Dry-run recording: https://califnco-purifier-admin.vercel.app/demo/AquaNova-Instagram-Dry-Run.mp4

Verified GitHub Actions run: https://github.com/dababayou/califnco-purifier/actions/runs/46933918367

[Add the live Instagram post and live workflow recording links after publishing.]

**9. WhatsApp Status bonus link (optional)**
[Link, only if WAHA actually posted a status. Leave empty otherwise.]

**10. Alternative tools used and reason**
- GitHub Actions cron plus a Node script instead of n8n or Make: free, runs daily without any machine switched on, and the workflow is reviewable code.
- The verified dry run uses Gemini 3.5 Flash-Lite for a fresh caption and hashtags and an AI-generated catalog JPEG from the public repository. A configured Hugging Face or Pollinations provider and Cloudinary can generate and host a fresh image per run.
- Vercel serverless function (`/api/notify`) instead of Firebase Cloud Functions: Cloud Functions need the paid Blaze plan, and it keeps the EmailJS and TextBee keys off the device.
- Firestore as the product source for the automation instead of Google Sheets: one catalog for the app and the poster, no extra Google API setup.
- GitHub-hosted JPEGs for the Android catalog: reviewers can access the same repository assets without a separate image-hosting account.
- Leaflet with OpenStreetMap tiles and Nominatim search for maps and addresses (as suggested, no card needed).

**11. Approach and notes (2 to 3 lines)**
The Expo app and Vite admin share Firebase Auth and Firestore. Firestore rules restrict wholesale prices to approved dealers and admins. The demo verifies COD and FCM push, and Vercel has endpoints for Razorpay test verification and configured email and SMS providers.

## Before you submit

- [ ] Every link opens in a private browser window (no login needed).
- [x] The recording shows app, admin and Firestore updating together, live.
- [ ] You can explain each part of the code, see "Know your code" in `README.md`.
