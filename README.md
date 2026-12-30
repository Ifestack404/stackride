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
