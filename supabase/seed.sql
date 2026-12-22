-- =============================================================================
-- PADANISA – The Telugu Kitchen | Development Seed Data
-- File: supabase/seed.sql
-- =============================================================================

-- 1. Platform & Compliance Settings
INSERT INTO platform_settings (id, mode, free_delivery_threshold_paise, standard_delivery_fee_paise, min_order_value_paise, tax_rate_bps, allowed_email_domains)
VALUES (1, 'DEVELOPMENT', 20000, 3000, 5000, 0, ARRAY['gmail.com'])
ON CONFLICT (id) DO NOTHING;

INSERT INTO compliance_settings (id, legal_business_name, fssai_status, support_email)
VALUES (1, 'PADANISA – The Telugu Kitchen', 'PENDING_REGISTRATION', 'support@padanisa.in')
ON CONFLICT (id) DO NOTHING;

-- 2. Primary Kitchen (Tirupati)
INSERT INTO kitchens (id, code, name, public_area_label, exact_address, latitude, longitude, max_delivery_radius_km, max_road_distance_km, max_simultaneous_orders, is_open, accepting_orders)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'TIRUPATI-01',
  'PADANISA – The Telugu Kitchen (Tirupati Flagship)',
  'Annamayya Nagar, Tirupati',
  '21-2-287/3, Rajiv Gandhi Colony, Annamayya Nagar, Tirupati, Andhra Pradesh 517501',
  13.6256,
  79.4244,
  3.00,
  4.50,
  15,
  TRUE,
  TRUE
) ON CONFLICT (code) DO NOTHING;

-- 3. Service Periods (Asia/Kolkata IST)
INSERT INTO service_periods (code, name_en, name_te, subtitle_en, subtitle_te, start_time_ist, end_time_ist, display_order) VALUES
('UDAYAM', 'PADANISA UDAYAM', 'పదనిస ఉదయం', 'Morning Tiffins', 'ఉదయపు టిఫిన్లు', '07:00:00', '11:00:00', 1),
('VINDU', 'PADANISA VINDU', 'పదనిస విందు', 'Traditional Lunch', 'మధ్యాహ్న భోజనం', '12:30:00', '16:00:00', 2),
('CHIRUTHINDI', 'PADANISA CHIRUTHINDI', 'పదనిస చిరుతిండి', 'Evening Snacks', 'సాయంత్రం స్నాక్స్', '17:00:00', '19:00:00', 3),
('RATRI_VINDU', 'PADANISA RATRI VINDU', 'పదనిస రాత్రి విందు', 'Dinner', 'రాత్రి భోజనం', '20:00:00', '23:00:00', 4)
ON CONFLICT (code) DO NOTHING;

-- 4. Categories
INSERT INTO categories (id, slug, name_en, name_te, is_healthy_collection, is_published, display_order) VALUES
('c1111111-1111-1111-1111-111111111101', 'udayam-tiffins', 'Morning Tiffins', 'ఉదయపు టిఫిన్లు', FALSE, TRUE, 1),
('c1111111-1111-1111-1111-111111111102', 'vindu-lunch', 'Vindu Lunch', 'విందు భోజనం', FALSE, TRUE, 2),
('c1111111-1111-1111-1111-111111111103', 'chiruthindi-snacks', 'Evening Snacks & Juices', 'చిరుతిండి & జ్యూసులు', FALSE, TRUE, 3),
('c1111111-1111-1111-1111-111111111104', 'ratri-vindu-dinner', 'Dinner Specials', 'రాత్రి విందు', FALSE, TRUE, 4),
('c1111111-1111-1111-1111-111111111105', 'padanisa-balamu', 'PADANISA BALAMU (Protein Bowls)', 'పదనిస బలం (ప్రోటీన్ బౌల్స్)', TRUE, FALSE, 5),
('c1111111-1111-1111-1111-111111111106', 'padanisa-phalam', 'PADANISA PHALAM (Fruit Bowls)', 'పదనిస ఫలం (ఫ్రూట్ బౌల్స్)', TRUE, FALSE, 6),
('c1111111-1111-1111-1111-111111111107', 'padanisa-ojas', 'PADANISA OJAS (Salads)', 'పదనిస ఓజస్ (సలాడ్లు)', TRUE, FALSE, 7),
('c1111111-1111-1111-1111-111111111108', 'padanisa-madhuram', 'PADANISA MADHURAM (Sweets)', 'పదనిస మధురం (మిఠాయిలు)', FALSE, FALSE, 8)
ON CONFLICT (slug) DO NOTHING;

-- 5. Delivery Zones
INSERT INTO delivery_zones (kitchen_id, name, pin_codes, is_restricted, is_active)
VALUES ('11111111-1111-1111-1111-111111111111', 'Annamayya Nagar & Central Tirupati', ARRAY['517501', '517502', '517507'], FALSE, TRUE);

-- 6. Coupons
INSERT INTO coupons (code, description, discount_type, discount_value, min_order_paise, max_discount_paise, is_active)
VALUES ('TELUGU10', '10% off on orders above ₹250 (Max ₹50)', 'PERCENTAGE', 10, 25000, 5000, TRUE)
ON CONFLICT (code) DO NOTHING;
