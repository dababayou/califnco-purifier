# Architecture and shared contract

Monorepo layout:

```
app/          Expo (React Native, TypeScript) Android app: Customer and Dealer roles
admin/        Vite + React + TypeScript admin panel, deployed on Vercel, plus api/notify.ts serverless function
automation/   Daily Instagram poster (Node 20 script + GitHub Actions cron) and WAHA WhatsApp Status script
tools/        One-off Node scripts: generate product images, seed Firestore, create the admin user
data/         products.json (catalog source of truth)
firestore.rules
```

Conventions: TypeScript strict where TS is used. No em-dashes anywhere (code comments, docs, UI text). Currency is INR, shown as "Rs." or the rupee sign. Plain, readable code with short comments only where the intent is not obvious.

## Roles

- customer: default. Sees retail price (mrp).
- dealer: registers with role "dealer" and dealerStatus "pending". Admin approves or rejects. Only an approved dealer can read wholesale prices and place orders.
- admin: created only by tools/create-admin.mjs (Admin SDK). users/{uid}.role == "admin". Uses the web admin panel only.

## Firestore collections

users/{uid}
- uid, name, email, phone (E.164 like +919876543210, optional), role ("customer" | "dealer" | "admin")
- dealerStatus ("none" | "pending" | "approved" | "rejected")
- businessName?, gstin? (dealers only)
- fcmToken? (native FCM token from the Android app)
- referralCode (6 char upper alphanumeric), referredBy? (a referral code)
- createdAt (serverTimestamp)

products/{productId}  (productId is the slug of the name, see data/products.json)
- name, category ("Water Purifiers" | "Dispensers" | "Pumps" | "Filters" | "Spares"), description
- mrp (number, rupees), image (public Cloudinary URL, may be empty string), stock (number), sortIndex (number)
- lastPostedAt? (Timestamp, set by the Instagram automation)

wholesale/{productId}
- price (number, rupees). Readable only by approved dealers and admin.

orders/{orderId}
- userId, userName, userEmail, userPhone, role ("customer" | "dealer"), bulk (boolean, true for dealer orders)
- items: [{ productId, name, image, qty, unitPrice }]
- subtotal, total (numbers)
- status ("placed" | "confirmed" | "shipped" | "delivered" | "cancelled")
- payment: { method ("razorpay" | "cod"), status ("paid" | "pending"), razorpayPaymentId? }
- address: { line, lat, lon }
- createdAt, updatedAt (serverTimestamp)

paymentAttempts/{razorpayOrderId} (server access)
- userId, amount (paise), verified-price order snapshot, createdAt
- After captured payment verification, one order is created under the same ID.

services/{serviceId}
- userId, userName, userEmail, userPhone
- type ("Installation" | "Repair" | "Filter change" | "Annual maintenance")
- productName, preferredDate (string YYYY-MM-DD), address (string), notes
- status ("open" | "scheduled" | "completed" | "cancelled"), adminNote
- createdAt, updatedAt

socialPosts/{postId}  (written by automation with the Admin SDK)
- productId, productName, caption, hashtags (string[]), imageUrl, igMediaId, postedAt, waStatus? ("sent" | "failed")

Queries avoid composite indexes: the app filters by userId only and sorts on the client. The admin panel orders by createdAt desc only.

## Notify API (Vercel serverless function, admin/api/notify.ts)

POST /api/notify
- Header: Authorization: Bearer <Firebase ID token>
- Body: { "event": "order_placed" | "order_status" | "dealer_status" | "service_booked" | "service_status", "id": "<doc id>" }
- Resolves the recipient: orders and services use doc.userId, dealer_status uses id as the uid.
- Authorization: caller must be admin (users/{uid}.role == "admin"), OR event is order_placed / service_booked and the doc's userId equals the caller uid.
- Builds a title and body from the doc (for example "Order #AB12CD status: shipped").
- Sends independent channels, each skipped when its env vars are missing or the user lacks the field:
  - push via firebase-admin messaging to users/{uid}.fcmToken (android channel id "default")
  - email via EmailJS REST (https://api.emailjs.com/api/v1.0/email/send) with template params { to_email, to_name, subject, message }
  - SMS via TextBee REST (https://api.textbee.dev/api/v1/gateway/devices/{TEXTBEE_DEVICE_ID}/send-sms, header x-api-key, body { recipients: [phone], message })
- Response: 200 { ok: true, results: { push: string, email: string, sms: string } } where each value is "sent", "skipped: reason" or "failed: reason". Never throws for a failed channel.
- Errors: 401 missing or bad token, 403 not allowed, 404 doc not found, 400 bad body.

Server env vars (Vercel): FIREBASE_SERVICE_ACCOUNT (the whole service account JSON as a string), EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY, EMAILJS_PRIVATE_KEY, TEXTBEE_API_KEY, TEXTBEE_DEVICE_ID.

## Razorpay test checkout

`POST /api/razorpay` requires a Firebase ID token. The `create` action takes product IDs, quantities, and delivery details. The server checks the buyer's role and calculates the amount using Firestore prices. The `confirm` action validates the Razorpay signature and captured INR payment before creating the order. Vercel reads the test key pair from `RAZORPAY_TEST_KEY_ID` and `RAZORPAY_TEST_KEY_SECRET`.

## Client env vars

app (Expo, EXPO_PUBLIC_ prefix): FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN, FIREBASE_PROJECT_ID, FIREBASE_STORAGE_BUCKET, FIREBASE_MESSAGING_SENDER_ID, FIREBASE_APP_ID, API_BASE_URL (the Vercel admin URL, no trailing slash), RAZORPAY_KEY_ID (rzp_test_...).
admin (Vite, VITE_ prefix): FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN, FIREBASE_PROJECT_ID, FIREBASE_APP_ID.

## Automation env vars (GitHub Actions secrets, also usable in a local .env)

FIREBASE_SERVICE_ACCOUNT, GROQ_API_KEY or GEMINI_API_KEY, HF_TOKEN or POLLINATIONS_API_KEY, CLOUDINARY_CLOUD_NAME, CLOUDINARY_UPLOAD_PRESET (unsigned), IG_USER_ID, IG_ACCESS_TOKEN. Optional overrides include GROQ_MODEL, HF_IMAGE_URL, POLLINATIONS_MODEL, GRAPH_HOST, and GRAPH_VERSION.

Instagram fetches the JPEG from the public Cloudinary URL. Pollinations uses an authenticated request to https://gen.pollinations.ai/image/{prompt}.
