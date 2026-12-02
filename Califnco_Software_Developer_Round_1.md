# Califnco — Round 1 Technical Assignment

Software Developer Hiring | Deadline: 02 December 2026 by 11:59 PM IST

## Role & Job Description

| Role             | Software Developer (Fresher)                                                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Work mode        | Work from Home                                                                                                                               |
| Pay              | ₹8,000/month during 2-month probation; ₹20,000/month after successful<br>probation.                                                          |
| Key              | Web & mobile app development; AI applications & automation; API integrations                                                                 |
| responsibilities | & backend development; Firebase/Firestore & database management;<br>payment gateway integrations; SaaS product development; AI coding tools. |

## 1. Mobile App (Mandatory — Android)

Build an E-Commerce Water Purifier App using any cross-platform framework and Firebase (₹0 cost).

| Role        | Requirements                                                                                                                                                                                                                                 |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Customer    | Catalog of 50+ items (purifiers, dispensers, pumps, filters, spares). AI/mock data is<br>fine, but images must match product names and look clean/realistic. Cart, checkout,<br>order history, service booking, profile, push notifications. |
| Dealer      | Separate login (role: “Dealer”). Sees the same products at a lower wholesale price,<br>places bulk orders, order history.                                                                                                                    |
| Admin Panel | View/manage orders, approve/reject dealers, service desk. Must be deployed live on<br>Vercel.                                                                                                                                                |

### Suggested Free Tools

| Purpose         | Tool                                 | Note                                          |
| --------------- | ------------------------------------ | --------------------------------------------- |
| Database & Auth | Firebase Auth + Firestore            | Free Spark plan                               |
| Push Alerts     | Firebase FCM                         | Free                                          |
| Product Images  | Cloudinary or ImgBB                  | Firebase Storage is not free                  |
| Payments        | Razorpay Test Mode                   | rzp*test* keys — zero KYC/documents<br>needed |
| Location        | OpenStreetMap, MapTiler, or Geoapify | Google Maps requires credit card              |
| Notifications   | EmailJS (email) · TextBee (SMS)      | —                                             |

## 2. AI Automation (Mandatory)

Automate posting 1 product daily to Instagram with an AI-generated image and AI-generated caption + hashtags without manual work.

- Suggested Stack: n8n (Docker) or Make.com · Meta Graph API · Google Sheets · Groq or Gemini API (captions) · Hugging Face Inference API (image gen) · Cloudinary/ImgBB (public hosting).

Tool Flexibility & Free Tiers: If a suggested tool’s free tier is unavailable or has changed, use another zero-cost alternative that achieves the same result. State your alternative and reason.

## Bonus & Evaluation

### Bonus (+15 pts)

| Bonus           | Details                                                                                                                | Points |
| --------------- | ---------------------------------------------------------------------------------------------------------------------- | ------ |
| WhatsApp Status | Post the daily product to WhatsApp Status via WAHA (free open-source, run locally via Docker). Use a secondary number. | +10    |
| App Polish      | Animations, image lightbox/zoom, referral system, dark mode.                                                           | +5     |

### Scoring (100 pts)

| Category               | Evaluation Criteria                                      | Points |
| ---------------------- | -------------------------------------------------------- | ------ |
| Mobile App (75 pts)    | Core app functionality (Customer, Dealer, Admin working) | 30     |
|                        | UI polish & realistic, relevant product imagery          | 15     |
|                        | Code structure, cleanliness & architecture               | 10     |
|                        | Firebase integration (Auth, Firestore, FCM alerts)       | 8      |
|                        | Razorpay checkout flow (test mode)                       | 5      |
|                        | Maps / Address integration (free alternative)            | 4      |
|                        | Email & SMS notifications working                        | 3      |
| AI Automation (25 pts) | Scheduled daily workflow (runs without manual input)     | 10     |
|                        | AI-generated product image in post                       | 8      |
|                        | AI-generated caption with hashtags                       | 7      |

Quality over Quantity: A few polished, working features score higher than an app trying to do everything with bugs or broken flows.

## Submission Requirements

### Mandatory Screen Recording

Submit a recording showing the Mobile App, Admin Panel and Firebase Firestore working together.

| Step           | Show                                         |
| -------------- | -------------------------------------------- |
| 1. Mobile App  | Perform an action, such as placing an order. |
| 2. Admin Panel | Show the same order appearing automatically. |
| 3. Firestore   | Show the corresponding database update.      |

All 3 must sync correctly. Demonstrate this complete flow live in your recording. Screenshots or presentations alone are not accepted.

- Recording: Include a clear, viewable recording link with your submission.

## Final Submission

- Submit your solution through the official Round 1 Submission Form (linked in your invitation email). Include your project links and screen recording.
- Google Drive Permissions: Set all submitted links to “Anyone with the link can view”. Locked links will be skipped.

AI coding tools are allowed. We evaluate whether you understand what you built and whether it works.
