# Submission form answers (draft)

Deadline: 2 December 2026, 11:59 PM IST. That is about 1:29 AM on 3 December in Surabaya (WIB), so aim to submit by the evening of 2 December WIB.

Edit anything in square brackets so it matches what you actually built and ran.

**3. Mobile framework used**
React Native / Expo

**4. GitHub repository link (public)**
https://github.com/dababayou/califnco-purifier

**5. Android APK download link (Google Drive)**
[Drive link, "Anyone with the link can view"]

**6. App screen recording link**
[Link to the recording that shows: Customer order, Dealer wholesale pricing, Admin portal, and the app, admin and Firestore staying in sync]

**7. Admin panel URL (live Vercel link)**
https://califnco-purifier-admin.vercel.app

Add the demo admin credentials from your local `tools/.env.demo` in the private form notes if the form allows it.

**8. AI automation recording link**
[Link to a recording of the GitHub Actions run (trigger "Run workflow"), the generated caption and image, and the live Instagram post]

**9. WhatsApp Status bonus link (optional)**
[Link, only if WAHA actually posted a status. Leave empty otherwise.]

**10. Alternative tools used and reason**
- GitHub Actions cron plus a Node script instead of n8n or Make: free, runs daily without any machine switched on, and the workflow is reviewable code.
- [Name the image provider that successfully generated the Instagram asset. Pollinations and Hugging Face both require credentials for this workflow.]
- Vercel serverless function (`/api/notify`) instead of Firebase Cloud Functions: Cloud Functions need the paid Blaze plan, and it keeps the EmailJS and TextBee keys off the device.
- Firestore as the product source for the automation instead of Google Sheets: one catalog for the app and the poster, no extra Google API setup.
- GitHub-hosted JPEGs for the Android catalog: reviewers can access the same repository assets without a separate image-hosting account.
- Leaflet with OpenStreetMap tiles and Nominatim search for maps and addresses (as suggested, no card needed).

**11. Approach and notes (2 to 3 lines)**
The Expo app and Vite admin share Firebase Auth and Firestore. Firestore rules restrict wholesale prices to approved dealers and admins. Vercel verifies Razorpay test payments and stores the credentials used for push, email and SMS.

## Before you submit

- [ ] Every link opens in a private browser window (no login needed).
- [ ] The recording shows app, admin and Firestore updating together, live.
- [ ] You can explain each part of the code, see "Know your code" in `README.md`.
