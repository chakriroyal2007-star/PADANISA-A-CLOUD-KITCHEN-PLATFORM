# PADANISA – The Telugu Kitchen | Architecture, Diagrams & Operations Runbook

## 1. System Architecture
```mermaid
flowchart LR
  C["Customer PWA (/customer)"] --> API["Next.js Route Handlers (/api/*)"]
  K["Kitchen Portal (/kitchen)"] --> API
  R["Rider Portal (/rider)"] --> API
  A["Admin Command Centre (/admin)"] --> API
  API --> AUTH["Supabase Auth / Dev OTP Guard"]
  API --> DB["Supabase PostgreSQL + RLS"]
  API --> OSRM["OSRM Routing & Distance"]
  C --> OSM["Leaflet + OpenStreetMap"]
```

## 2. Order Lifecycle State Machine
```mermaid
stateDiagram-v2
  [*] --> PLACED
  PLACED --> KITCHEN_ACCEPTED
  PLACED --> KITCHEN_REJECTED
  PLACED --> CUSTOMER_CANCELLED
  KITCHEN_ACCEPTED --> PREPARING
  PREPARING --> PACKED
  PACKED --> READY_FOR_PICKUP
  READY_FOR_PICKUP --> HANDED_OVER
  HANDED_OVER --> PICKED_UP
  PICKED_UP --> OUT_FOR_DELIVERY
  OUT_FOR_DELIVERY --> DELIVERED
  OUT_FOR_DELIVERY --> DELIVERY_FAILED
  DELIVERED --> [*]
```

## 3. Core Database ER Overview
```mermaid
erDiagram
  PROFILES ||--o{ CUSTOMER_ADDRESSES : has
  PROFILES ||--o{ ORDERS : places
  KITCHENS ||--o{ MENU_ITEMS : serves
  ORDERS ||--|{ ORDER_ITEMS : contains
  ORDERS ||--o| DELIVERY_ASSIGNMENTS : assigned_to
  RIDERS ||--o{ DELIVERY_ASSIGNMENTS : fulfills
  ORDERS ||--o| COD_COLLECTIONS : records
  RIDERS ||--o{ CASH_SETTLEMENTS : settles
```

## 4. Supabase & SMTP Setup Guide
1. Open your Supabase project (`https://sbgqlvzdxwmxlymhkuse.supabase.co`).
2. Run `supabase/migrations/202612220001_core_schema.sql` and `supabase/migrations/202612220002_rls_and_rpcs.sql` in the SQL Editor.
3. Run `supabase/seed.sql` to populate the Tirupati kitchen, 4 service periods, categories, and delivery zones.
4. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` (or Vercel/hosting environment variables).
5. Configure Custom SMTP in **Supabase Auth → Project Settings → SMTP** for production Email OTP delivery.
6. Set `ENABLE_DEV_LOCAL_AUTH=false` in production.

## 5. Role User Guides
- **Founder / Admin**: Provision kitchen & rider emails in `/admin → Riders & Staff` before they sign in. Use `PRE_LAUNCH` mode until FSSAI and local approvals are confirmed. Settle rider COD cash in `COD & Settlements`.
- **Kitchen Staff**: Open `/kitchen`, keep Kitchen Open, tap **Accept Order → Start Preparing → Mark Packed → Ready for Pickup → Confirm Parcel Handover** once the assigned rider arrives.
- **Delivery Partner**: Open `/rider`, toggle **Online**, accept assignments, view exact pickup address (`21-2-287/3, Rajiv Gandhi Colony, Annamayya Nagar, Tirupati`), keep the browser open during active GPS tracking, collect exact COD cash, and enter the customer's 4-digit confirmation code.

## 6. Security & Commercial Launch Checklist
- [ ] Supabase RLS migrations applied and verified.
- [ ] Production SMTP configured and `ENABLE_DEV_LOCAL_AUTH=false`.
- [ ] FSSAI registration number entered in Compliance Settings.
- [ ] Founder-approved final menu prices & portions published.
- [ ] Switch `platform_settings.mode` from `PRE_LAUNCH` / `DEVELOPMENT` to `COMMERCIAL` only after legal/licensing sign-off.
