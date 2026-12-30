# StackRide — Ride-hailing concept demo

Complete ride-hailing demo by **IFE STACK**: Lagos ↔ Houston.

## What's inside
- Home hero + booking widget, multi-page app (Ride, Live Trip, History, Wallet, Saved, Driver, Admin, Pricing, Safety, Support, Account)
- Interactive OpenStreetMap (Leaflet, no API key): pickup/drop-off search (seeded places + Nominatim geocoding), **real OSRM road routing** (geometry/distance/duration, straight-line fallback), multi-stop trips, airport presets with flight number
- Fare estimates NGN/USD, car classes (StackBike, Economy, Comfort, StackXL), surge label, promos, schedule ride
- Driver matching animation, driver card with plate + trip PIN, live trip simulation with moving car, ETA, stages, cancel, receipt + rating + tip
- **Paystack test-mode payments**: Inline checkout for ride fare + wallet top-up (card, bank transfer, USSD, bank, QR, mobile money, EFT), server-side verification in `api/paystack-verify.js`, wallet credited only after verified amount/currency, receipt references + payment history, `supabase/payments-schema.sql`
- Fare split (1–4 riders + share), surge explanation, carbon-saved estimate, loyalty points (earn/redeem), favourite routes + one-tap rebook, driver/rider chat, SOS, shareable live-trip link (`/shared`), scheduled-ride reminders + browser notifications, saved places, trip history
- Driver dashboard (online toggle, requests, earnings chart) and admin overview (rides, revenue, drivers)
- Auth demo + Supabase-ready (Google + email when env vars set), profile avatar, safety/share trip, FAQ
- **Rider / Driver accounts**: account opening asks "I am joining as" Rider or Driver before Google/email/demo sign-in; role persists locally + `profiles.role` in Supabase (run `supabase/role-schema.sql`), shows as a header/account badge, routes drivers to dashboard + KYC onboarding and riders to booking, and can be switched anytime on the Account page
- **Profile management** (`/account` or `/profile`): avatar upload with square crop/preview/remove, display name, email, phone + verified badge, Rider/Driver role, bio, home/work addresses mirrored to Saved places, emergency contact, language/currency/units + notification preferences, default payment method, driver profile (car make/model/colour/plate, licence last-4 sync, KYC status), rating/trips/loyalty/wallet stats, change password, export my data (JSON), demo delete account. Syncs to Supabase `profiles` + `avatars` storage bucket (run `supabase/profile-schema.sql`); local-storage fallback keeps the demo working without it
- Light/dark, mobile tab bar, installable PWA

Honest labels: concept demo, sample drivers/trips/prices, no real rides dispatched.

## Run
```bash
npm install
npm run dev
npm run build
```

## Optional backend
Copy `.env.example` to `.env` and add Supabase URL + anon key, then run `supabase/schema.sql` in the Supabase SQL Editor. Without env vars the app runs fully in demo mode (localStorage).

## Deploy
Import this repo on Vercel (Vite preset) and deploy. For Paystack test mode add
in Vercel → Settings → Environment Variables (Production), then redeploy:
`VITE_PAYSTACK_PUBLIC_KEY` = pk_test_… and `PAYSTACK_SECRET_KEY` = sk_test_…
(server-only). Run `supabase/payments-schema.sql` in Supabase SQL Editor.
Test card 4084 0840 8408 4081, any future expiry, CVV 408 — no real money.

## Web app (PWA) + mobile app (Capacitor)

**Installable web app:** open https://stackride.vercel.app/ and tap **Install app**
(Account page or footer), or browser menu → Install app. On iPhone/iPad Safari:
Share → Add to Home Screen. Standalone full-screen, offline app shell,
192/512 + maskable icons (generated at build time), Book/History shortcuts.

**Native wrap with Capacitor** (`com.ifestack.stackride`):
```bash
npm install
npm run build
npx cap add android   # once, creates android/
npx cap add ios       # once, creates ios/ (Mac + Xcode required)
npm run cap:sync      # rebuild web + sync into native projects
npm run cap:android   # open in Android Studio
npm run cap:ios       # open in Xcode
```
Splash screen + status bar are configured in `capacitor.config.json`
(dark `#0b0e13`). Play Store / App Store submission needs your own
Google Play ($25 once) / Apple Developer ($99/yr) accounts. Supabase
Google sign-in redirect must include the native app return URL when
shipping native builds.

## Real-launch integrations (env-gated, demo-safe)

Every integration below is wired in and switches on when its env vars are
set in Vercel (Production) + redeploy. Without keys the free/demo fallback
keeps the app fully working. Live status: **/integrations** page (booleans
only, never key values). Secrets never go in chat or client code.

| Integration | Code | Env vars | Where to get keys | Fallback |
|---|---|---|---|---|
| Google Maps Places + Directions/traffic | `api/maps.js` server proxy | `VITE_GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_SERVER_KEY` | console.cloud.google.com → enable Places API + Directions API → Credentials (restrict keys by domain/API; billing required) | OSM + Nominatim + OSRM |
| Mapbox (alternative) | `api/maps.js` | `VITE_MAPBOX_TOKEN`, `MAPBOX_TOKEN` | account.mapbox.com → Access tokens | OSM stack |
| Termii SMS OTP | `api/sms.js` | `TERMII_API_KEY`, `TERMII_SENDER_ID` | termii.com dashboard → API key; register/approve a Sender ID | Labelled demo code in-app |
| Twilio Verify (alternative) | `api/sms.js` | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` | console.twilio.com → Verify → create service | Demo code |
| Firebase Cloud Messaging | `public/firebase-messaging-sw.js`, `registerPush()` | `VITE_FIREBASE_*` (6 vars incl. VAPID) | console.firebase.google.com → project → Web app config + Cloud Messaging → Web Push certificates (VAPID) | Local browser notifications |
| Supabase Realtime driver GPS | `driver_locations` + realtime channel | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | supabase.com project → Settings → API; run `supabase/real-launch-schema.sql` | Simulated movement |
| Resend email receipts | `api/email.js` | `RESEND_API_KEY`, `EMAIL_FROM` | resend.com → API Keys; verify your domain for a custom sender | In-app receipt |
| SendGrid (alternative) | `api/email.js` | `SENDGRID_API_KEY`, `EMAIL_FROM` | sendgrid.com → API Keys; verify sender identity | In-app receipt |
| VerifyMe / QoreID KYC | `api/kyc.js` | `VERIFYME_API_KEY` (+ optional `VERIFYME_BASE_URL`, `VERIFYME_VERIFY_PATH`) | app.verifyme.ng — business approval required; confirm exact endpoint in your issued docs | Demo pending review |
| Smile ID KYC (alternative) | `api/kyc.js` | `SMILE_PARTNER_ID`, `SMILE_API_KEY`, `SMILE_ENVIRONMENT=sandbox` | usesmileid.com portal → partner ID + API key (sandbox first) | Demo pending review |
| Paystack split + driver payouts | `api/paystack-split.js` | `PAYSTACK_SECRET_KEY` (sk_test_ first), `PAYSTACK_ALLOW_LIVE_PAYOUTS` | dashboard.paystack.com → Developers → API Keys. Subaccounts/splits/transfers need a registered business + compliance for live money; live payouts stay blocked until `PAYSTACK_ALLOW_LIVE_PAYOUTS=true` | Demo payout queue |

Also run `supabase/real-launch-schema.sql` (push_tokens, driver_locations,
driver_kyc, payout_requests + RLS + Realtime publication) in the Supabase
SQL Editor. KYC stores status/reference only — never raw ID numbers.
