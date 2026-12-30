# StackRide — Ride-hailing concept demo

Complete ride-hailing demo by **IFE STACK**: Lagos ↔ Houston.

## What's inside
- Home hero + booking widget, multi-page app (Ride, Live Trip, History, Wallet, Saved, Driver, Admin, Pricing, Safety, Support, Account)
- Interactive OpenStreetMap (Leaflet, no API key): pickup/drop-off search (seeded places + Nominatim geocoding), route line, distance/duration
- Fare estimates NGN/USD, car classes (StackBike, Economy, Comfort, StackXL), surge label, promos, schedule ride
- Driver matching animation, driver card with plate + trip PIN, live trip simulation with moving car, ETA, stages, cancel, receipt + rating + tip
- Wallet/payment methods demo (card, bank transfer, USSD, cash — Paystack-ready), saved places, trip history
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
Import this repo on Vercel (Vite preset, no env vars required) and deploy.
