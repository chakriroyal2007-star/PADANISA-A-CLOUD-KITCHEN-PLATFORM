# PADANISA – The Telugu Kitchen (పదనిస)

> **రుచుల రాగం... ప్రతి ముద్దలో తెలుగుతనం!**  
> *A Symphony of Authentic Telugu Flavours.*

A full-stack, single-brand cloud kitchen & Cash-on-Delivery (COD) food-tech operating system built for **PADANISA** in Tirupati (`Annamayya Nagar, Rajiv Gandhi Colony`).

## Portals
- `/` — Welcome & Role Selection
- `/auth` — Passwordless Email OTP Authentication
- `/customer` & `/customer/onboarding` — Customer Ordering, Smart Meal Clock, Cart, COD Checkout, Live Tracking & Live Share
- `/kitchen` — Kitchen Partner Portal (Orders, Fresh Batch, Sold-Out Controls, KOT)
- `/rider` — Delivery Partner Portal (Online/Offline, Exact Pickup, Live GPS, COD Collection, Earnings)
- `/admin` — Founder Command Centre (Analytics, Dispatch, COD Settlements, Inventory, Expenses, Compliance & Modes)

## Quick Start (Local Development)
```bash
cp .env.example .env.local
npm install --legacy-peer-deps
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

In local dev mode (`ENABLE_DEV_LOCAL_AUTH=true`), 6-digit OTPs are logged to the server terminal so you can test all 4 portals immediately without SMTP credentials.

## Verification
```bash
npm run typecheck
npm test
npm run build
```

See [docs/ARCHITECTURE_AND_RUNBOOK.md](docs/ARCHITECTURE_AND_RUNBOOK.md) for the complete architecture, ER diagram, order state machine, Supabase setup, and commercial launch checklist.
