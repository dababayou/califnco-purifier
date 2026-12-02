# Submission form answers (draft)

Deadline: 2 December 2026, 11:59 PM IST. That is about 1:29 AM on 3 December in Surabaya (WIB), so aim to submit by the evening of 2 December WIB.

Edit anything in square brackets so it matches what you actually built and ran.

**3. Mobile framework used**
React Native / Expo

**4. GitHub repository link (public)**
[https://github.com/YOUR_USER/aquanova-store] Push this whole folder. Check that no `.env` or `serviceAccount.json` is committed.

**5. Android APK download link (Google Drive)**
[Drive link, "Anyone with the link can view"]

**6. App screen recording link**
[Link to the recording that shows: Customer order, Dealer wholesale pricing, Admin portal, and the app, admin and Firestore staying in sync]

**7. Admin panel URL (live Vercel link)**
[https://YOUR-ADMIN.vercel.app] Add demo admin credentials in the notes if the form allows it.

**8. AI automation recording link**
[Link to a recording of the GitHub Actions run (trigger "Run workflow"), the generated caption and image, and the live Instagram post]

**9. WhatsApp Status bonus link (optional)**
[Link, only if WAHA actually posted a status. Leave empty otherwise.]

**10. Alternative tools used and reason**
- GitHub Actions cron plus a Node script instead of n8n or Make: free, runs daily without any machine switched on, and the workflow is reviewable code.
- Pollinations (free, no key) for image generation, with Hugging Face as an optional provider when a token is set: [replace with the provider you really used and why].
- Vercel serverless function (`/api/notify`) instead of Firebase Cloud Functions: Cloud Functions need the paid Blaze plan, and it keeps the EmailJS and TextBee keys off the device.
- Firestore as the product source for the automation instead of Google Sheets: one catalog for the app and the poster, no extra Google API setup.
- Leaflet with OpenStreetMap tiles and Nominatim search for maps and addresses (as suggested, no card needed).

**11. Approach and notes (2 to 3 lines)**
Expo app with the Firebase JS SDK; roles are enforced by Firestore rules, and wholesale prices live in a separate collection that only approved dealers can read. One Vercel project hosts the admin panel and a serverless function that sends push, email and SMS so keys never ship in the APK. Trade-off: order totals are computed in the app because server side validation needs paid Cloud Functions. Key learning: designing security rules around documents, not fields.

## Before you submit

- [ ] Every link opens in a private browser window (no login needed).
- [ ] The recording shows app, admin and Firestore updating together, live.
- [ ] You can explain each part of the code, see "Know your code" in `README.md`.
