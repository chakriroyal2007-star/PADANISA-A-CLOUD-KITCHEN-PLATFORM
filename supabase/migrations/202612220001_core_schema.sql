-- =============================================================================
-- PADANISA – The Telugu Kitchen | Core PostgreSQL Schema
-- Migration: 202612220001_core_schema.sql
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -----------------------------------------------------------------------------
-- 1. ENUMS
-- -----------------------------------------------------------------------------
CREATE TYPE app_role AS ENUM ('customer', 'kitchen', 'rider', 'admin');
CREATE TYPE platform_mode AS ENUM ('DEVELOPMENT', 'PRE_LAUNCH', 'COMMERCIAL');
CREATE TYPE dietary_type AS ENUM ('VEG', 'EGG', 'NON_VEG');
CREATE TYPE service_period_code AS ENUM ('UDAYAM', 'VINDU', 'CHIRUTHINDI', 'RATRI_VINDU');

CREATE TYPE order_status AS ENUM (
  'PLACED',
  'KITCHEN_ACCEPTED',
  'PREPARING',
  'PACKED',
  'READY_FOR_PICKUP',
  'HANDED_OVER',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'KITCHEN_REJECTED',
  'CUSTOMER_CANCELLED',
  'ADMIN_CANCELLED',
  'DELIVERY_FAILED',
  'RETURNED'
);

CREATE TYPE delivery_assignment_status AS ENUM (
  'OFFERED',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
  'ARRIVED_AT_KITCHEN',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED',
  'CANCELLED'
);

CREATE TYPE cod_payment_status AS ENUM (
  'PENDING_COLLECTION',
  'COLLECTED',
  'COLLECTION_FAILED',
  'DISPUTED',
  'ADJUSTED'
);

CREATE TYPE settlement_status AS ENUM (
  'UNSETTLED',
  'PARTIALLY_SETTLED',
  'SETTLED',
  'DISPUTED'
);

CREATE TYPE inventory_tx_type AS ENUM (
  'PURCHASE',
  'CONSUMPTION',
  'WASTAGE',
  'ADJUSTMENT',
  'RETURN'
);

-- -----------------------------------------------------------------------------
-- 2. IDENTITY & ACCESS
-- -----------------------------------------------------------------------------
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  mobile_number TEXT,
  mobile_verified BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'te')),
  spice_preference TEXT DEFAULT 'MEDIUM',
  is_onboarded BOOLEAN NOT NULL DEFAULT FALSE,
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  deletion_requested_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  approved_by UUID REFERENCES profiles(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role)
);

CREATE TABLE customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home' CHECK (label IN ('Home', 'Work', 'Other')),
  house_flat_no TEXT NOT NULL,
  building_name TEXT,
  street TEXT NOT NULL,
  locality TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Tirupati',
  state TEXT NOT NULL DEFAULT 'Andhra Pradesh',
  pin_code TEXT NOT NULL,
  landmark TEXT,
  delivery_instructions TEXT,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. KITCHEN & SMART MEAL CLOCK
-- -----------------------------------------------------------------------------
CREATE TABLE kitchens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  public_area_label TEXT NOT NULL,
  exact_address TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  max_delivery_radius_km NUMERIC(5,2) NOT NULL DEFAULT 3.00,
  max_road_distance_km NUMERIC(5,2) NOT NULL DEFAULT 4.50,
  max_simultaneous_orders INTEGER NOT NULL DEFAULT 15,
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  accepting_orders BOOLEAN NOT NULL DEFAULT TRUE,
  pause_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE kitchen_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kitchen_id UUID NOT NULL REFERENCES kitchens(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  staff_role TEXT NOT NULL DEFAULT 'MANAGER',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (kitchen_id, user_id)
);

CREATE TABLE service_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code service_period_code NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_te TEXT NOT NULL,
  subtitle_en TEXT NOT NULL,
  subtitle_te TEXT NOT NULL,
  start_time_ist TIME NOT NULL,
  end_time_ist TIME NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE kitchen_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kitchen_id UUID NOT NULL REFERENCES kitchens(id) ON DELETE CASCADE,
  override_date DATE NOT NULL,
  is_holiday BOOLEAN NOT NULL DEFAULT FALSE,
  custom_open_time TIME,
  custom_close_time TIME,
  notes TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. MENU & FRESH BATCH
-- -----------------------------------------------------------------------------
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_te TEXT NOT NULL,
  description_en TEXT,
  description_te TEXT,
  is_healthy_collection BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kitchen_id UUID NOT NULL REFERENCES kitchens(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_te TEXT NOT NULL,
  description_en TEXT NOT NULL,
  description_te TEXT NOT NULL,
  subcategory TEXT,
  image_url TEXT,
  price_paise INTEGER NOT NULL CHECK (price_paise >= 0),
  packaging_cost_paise INTEGER NOT NULL DEFAULT 0 CHECK (packaging_cost_paise >= 0),
  recipe_cost_paise INTEGER NOT NULL DEFAULT 0 CHECK (recipe_cost_paise >= 0),
  portion_size TEXT NOT NULL DEFAULT '1 Serving',
  prep_time_minutes INTEGER NOT NULL DEFAULT 15 CHECK (prep_time_minutes > 0),
  dietary_type dietary_type NOT NULL DEFAULT 'VEG',
  ingredients TEXT[] NOT NULL DEFAULT '{}',
  allergens TEXT[] NOT NULL DEFAULT '{}',
  nutrition_info JSONB,
  customization_config JSONB NOT NULL DEFAULT '[]'::jsonb,
  stock_quantity INTEGER NOT NULL DEFAULT 25 CHECK (stock_quantity >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  is_draft_proposal BOOLEAN NOT NULL DEFAULT FALSE,
  is_sold_out BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_daily_special BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE menu_item_service_periods (
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  service_period_code service_period_code NOT NULL,
  PRIMARY KEY (menu_item_id, service_period_code)
);

CREATE TABLE daily_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kitchen_id UUID NOT NULL REFERENCES kitchens(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  batch_code TEXT NOT NULL UNIQUE,
  prepared_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  available_until TIMESTAMPTZ NOT NULL,
  total_portions INTEGER NOT NULL CHECK (total_portions > 0),
  reserved_portions INTEGER NOT NULL DEFAULT 0 CHECK (reserved_portions >= 0),
  sold_portions INTEGER NOT NULL DEFAULT 0 CHECK (sold_portions >= 0),
  wastage_portions INTEGER NOT NULL DEFAULT 0 CHECK (wastage_portions >= 0),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXHAUSTED', 'EXPIRED', 'CLOSED')),
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_batch_portions CHECK (reserved_portions + sold_portions + wastage_portions <= total_portions)
);

-- -----------------------------------------------------------------------------
-- 5. SHOPPING CART & FAVOURITES
-- -----------------------------------------------------------------------------
CREATE TABLE carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 50),
  selected_customizations JSONB NOT NULL DEFAULT '[]'::jsonb,
  special_instructions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE favourites (
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, menu_item_id)
);

-- -----------------------------------------------------------------------------
-- 6. ORDERS & LIFECYCLE
-- -----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1;

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  kitchen_id UUID NOT NULL REFERENCES kitchens(id),
  customer_id UUID NOT NULL REFERENCES profiles(id),
  address_id UUID REFERENCES customer_addresses(id),
  delivery_address_snapshot JSONB NOT NULL,
  delivery_latitude DOUBLE PRECISION NOT NULL,
  delivery_longitude DOUBLE PRECISION NOT NULL,
  service_period service_period_code NOT NULL,
  status order_status NOT NULL DEFAULT 'PLACED',
  cod_status cod_payment_status NOT NULL DEFAULT 'PENDING_COLLECTION',
  subtotal_paise INTEGER NOT NULL CHECK (subtotal_paise >= 0),
  discount_paise INTEGER NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  packaging_paise INTEGER NOT NULL DEFAULT 0 CHECK (packaging_paise >= 0),
  delivery_fee_paise INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_paise >= 0),
  tax_paise INTEGER NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  total_payable_paise INTEGER NOT NULL CHECK (total_payable_paise >= 0),
  applied_coupon_code TEXT,
  special_instructions TEXT,
  estimated_prep_minutes INTEGER NOT NULL DEFAULT 25,
  rejection_reason TEXT,
  cancellation_reason TEXT,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  prepared_at TIMESTAMPTZ,
  packed_at TIMESTAMPTZ,
  handed_over_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES menu_items(id),
  batch_id UUID REFERENCES daily_batches(id),
  item_name_en TEXT NOT NULL,
  item_name_te TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_paise INTEGER NOT NULL CHECK (unit_price_paise >= 0),
  customization_price_paise INTEGER NOT NULL DEFAULT 0 CHECK (customization_price_paise >= 0),
  line_total_paise INTEGER NOT NULL CHECK (line_total_paise >= 0),
  selected_customizations JSONB NOT NULL DEFAULT '[]'::jsonb,
  special_instructions TEXT
);

CREATE TABLE order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  previous_status order_status,
  new_status order_status NOT NULL,
  actor_id UUID REFERENCES profiles(id),
  actor_role app_role,
  reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE idempotency_keys (
  key TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  response_status INTEGER NOT NULL,
  response_body JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 7. DELIVERY, RIDERS & LIVE GPS
-- -----------------------------------------------------------------------------
CREATE TABLE riders (
  id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  vehicle_type TEXT NOT NULL DEFAULT 'Two-Wheeler',
  vehicle_registration TEXT,
  license_verified BOOLEAN NOT NULL DEFAULT FALSE,
  insurance_verified BOOLEAN NOT NULL DEFAULT FALSE,
  emergency_contact TEXT,
  approval_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING', 'APPROVED', 'SUSPENDED')),
  is_online BOOLEAN NOT NULL DEFAULT FALSE,
  current_latitude DOUBLE PRECISION,
  current_longitude DOUBLE PRECISION,
  last_location_at TIMESTAMPTZ,
  approved_by UUID REFERENCES profiles(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE delivery_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kitchen_id UUID NOT NULL REFERENCES kitchens(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  pin_codes TEXT[] NOT NULL DEFAULT '{}',
  is_restricted BOOLEAN NOT NULL DEFAULT FALSE,
  extra_delivery_fee_paise INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE delivery_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_code TEXT NOT NULL UNIQUE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  rider_id UUID NOT NULL REFERENCES riders(id),
  status delivery_assignment_status NOT NULL DEFAULT 'OFFERED',
  assigned_by UUID REFERENCES profiles(id),
  distance_km NUMERIC(6,2),
  rider_earning_paise INTEGER NOT NULL DEFAULT 4000 CHECK (rider_earning_paise >= 0),
  offer_expires_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  arrived_at_kitchen_at TIMESTAMPTZ,
  picked_up_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent more than one active delivery assignment per order
CREATE UNIQUE INDEX uq_active_order_assignment
  ON delivery_assignments(order_id)
  WHERE status NOT IN ('REJECTED', 'EXPIRED', 'FAILED', 'CANCELLED');

CREATE TABLE rider_locations (
  id BIGSERIAL PRIMARY KEY,
  assignment_id UUID NOT NULL REFERENCES delivery_assignments(id) ON DELETE CASCADE,
  rider_id UUID NOT NULL REFERENCES riders(id) ON DELETE CASCADE,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  accuracy_meters DOUBLE PRECISION,
  heading DOUBLE PRECISION,
  speed_mps DOUBLE PRECISION,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE delivery_confirmation_codes (
  order_id UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  plain_code_for_customer TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tracking_share_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES profiles(id),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 8. COD LEDGER & SETTLEMENTS
-- -----------------------------------------------------------------------------
CREATE TABLE cod_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  rider_id UUID NOT NULL REFERENCES riders(id),
  expected_amount_paise INTEGER NOT NULL CHECK (expected_amount_paise >= 0),
  collected_amount_paise INTEGER NOT NULL CHECK (collected_amount_paise >= 0),
  discrepancy_paise INTEGER GENERATED ALWAYS AS (collected_amount_paise - expected_amount_paise) STORED,
  status cod_payment_status NOT NULL DEFAULT 'COLLECTED',
  settlement_status settlement_status NOT NULL DEFAULT 'UNSETTLED',
  notes TEXT,
  collected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE rider_earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id UUID NOT NULL REFERENCES riders(id),
  order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL REFERENCES delivery_assignments(id),
  base_earning_paise INTEGER NOT NULL DEFAULT 4000,
  distance_bonus_paise INTEGER NOT NULL DEFAULT 0,
  incentive_paise INTEGER NOT NULL DEFAULT 0,
  total_earning_paise INTEGER GENERATED ALWAYS AS (base_earning_paise + distance_bonus_paise + incentive_paise) STORED,
  settlement_status settlement_status NOT NULL DEFAULT 'UNSETTLED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cash_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  settlement_number TEXT NOT NULL UNIQUE,
  rider_id UUID NOT NULL REFERENCES riders(id),
  gross_cash_collected_paise INTEGER NOT NULL CHECK (gross_cash_collected_paise >= 0),
  rider_earnings_deducted_paise INTEGER NOT NULL DEFAULT 0 CHECK (rider_earnings_deducted_paise >= 0),
  net_cash_remitted_paise INTEGER NOT NULL CHECK (net_cash_remitted_paise >= 0),
  settlement_model TEXT NOT NULL DEFAULT 'NET_SETTLEMENT' CHECK (settlement_model IN ('GROSS_REMITTANCE', 'NET_SETTLEMENT')),
  settled_by UUID NOT NULL REFERENCES profiles(id),
  notes TEXT,
  settled_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cash_settlement_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  settlement_id UUID NOT NULL REFERENCES cash_settlements(id) ON DELETE CASCADE,
  cod_collection_id UUID NOT NULL UNIQUE REFERENCES cod_collections(id) ON DELETE RESTRICT,
  amount_paise INTEGER NOT NULL
);

-- -----------------------------------------------------------------------------
-- 9. INVENTORY, RECIPES & EXPENSES
-- -----------------------------------------------------------------------------
CREATE TABLE ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kitchen_id UUID NOT NULL REFERENCES kitchens(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  current_stock NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  reorder_threshold NUMERIC(12,3) NOT NULL DEFAULT 0,
  unit_cost_paise INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost_paise >= 0),
  supplier_name TEXT,
  expiry_date DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE inventory_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  tx_type inventory_tx_type NOT NULL,
  quantity_delta NUMERIC(12,3) NOT NULL,
  unit_cost_paise INTEGER,
  notes TEXT,
  actor_id UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kitchen_id UUID NOT NULL REFERENCES kitchens(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  recorded_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 10. OFFERS, REVIEWS, NOTIFICATIONS, WAITLIST & COMPLIANCE
-- -----------------------------------------------------------------------------
CREATE TABLE coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('PERCENTAGE', 'FIXED', 'FREE_DELIVERY')),
  discount_value INTEGER NOT NULL CHECK (discount_value >= 0),
  min_order_paise INTEGER NOT NULL DEFAULT 0,
  max_discount_paise INTEGER,
  max_redemptions_per_user INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ
);

CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES profiles(id),
  food_rating INTEGER NOT NULL CHECK (food_rating BETWEEN 1 AND 5),
  delivery_rating INTEGER NOT NULL CHECK (delivery_rating BETWEEN 1 AND 5),
  comment TEXT,
  is_verified_order BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target_role app_role,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE service_area_waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  locality TEXT NOT NULL,
  pin_code TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE platform_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  mode platform_mode NOT NULL DEFAULT 'DEVELOPMENT',
  free_delivery_threshold_paise INTEGER NOT NULL DEFAULT 20000,
  standard_delivery_fee_paise INTEGER NOT NULL DEFAULT 3000,
  min_order_value_paise INTEGER NOT NULL DEFAULT 5000,
  tax_rate_bps INTEGER NOT NULL DEFAULT 0,
  allowed_email_domains TEXT[] NOT NULL DEFAULT ARRAY['gmail.com'],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE compliance_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  legal_business_name TEXT NOT NULL DEFAULT 'PADANISA – The Telugu Kitchen',
  fssai_status TEXT NOT NULL DEFAULT 'PENDING_REGISTRATION',
  fssai_license_number TEXT,
  support_email TEXT NOT NULL DEFAULT 'support@padanisa.in',
  support_phone TEXT,
  grievance_officer TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID REFERENCES profiles(id),
  actor_role app_role,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_orders_customer ON orders(customer_id, placed_at DESC);
CREATE INDEX idx_orders_status ON orders(status, placed_at DESC);
CREATE INDEX idx_rider_locations_assignment ON rider_locations(assignment_id, recorded_at DESC);
CREATE INDEX idx_notifications_user ON notifications(user_id, is_read, created_at DESC);
CREATE INDEX idx_menu_items_category ON menu_items(category_id, display_order);
