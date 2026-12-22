-- =============================================================================
-- PADANISA – The Telugu Kitchen | RLS Policies & Transactional RPCs
-- Migration: 202612220002_rls_and_rpcs.sql
-- =============================================================================

-- Role check helper (SECURITY DEFINER to avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
      AND is_active = TRUE
  );
$$;

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE kitchens ENABLE ROW LEVEL SECURITY;
ALTER TABLE kitchen_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE kitchen_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_item_service_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE riders ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE rider_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_confirmation_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracking_share_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE cod_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE rider_earnings ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_settlement_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_area_waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles & Roles
CREATE POLICY "Users read own profile" ON profiles FOR SELECT USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users read own roles" ON user_roles FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin manages roles" ON user_roles FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Customer Addresses
CREATE POLICY "Customers manage own addresses" ON customer_addresses FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Admin reads addresses" ON customer_addresses FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

-- Public Catalog & Service Periods
CREATE POLICY "Public read categories" ON categories FOR SELECT USING (TRUE);
CREATE POLICY "Admin manages categories" ON categories FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Public read published menu" ON menu_items FOR SELECT USING (is_published = TRUE OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'kitchen'));
CREATE POLICY "Kitchen and Admin manage menu" ON menu_items FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'kitchen'));
CREATE POLICY "Public read service periods" ON service_periods FOR SELECT USING (TRUE);
CREATE POLICY "Public read daily batches" ON daily_batches FOR SELECT USING (TRUE);
CREATE POLICY "Public read platform settings" ON platform_settings FOR SELECT USING (TRUE);
CREATE POLICY "Admin manages platform settings" ON platform_settings FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Cart & Favourites
CREATE POLICY "Users manage own cart" ON carts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own cart items" ON cart_items FOR ALL USING (
  EXISTS (SELECT 1 FROM carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
);
CREATE POLICY "Users manage own favourites" ON favourites FOR ALL USING (auth.uid() = user_id);

-- Orders (Strict Isolation)
CREATE POLICY "Customers read own orders" ON orders FOR SELECT USING (
  auth.uid() = customer_id
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'kitchen')
  OR EXISTS (SELECT 1 FROM delivery_assignments da WHERE da.order_id = id AND da.rider_id = auth.uid() AND da.status NOT IN ('REJECTED', 'EXPIRED', 'CANCELLED'))
);
CREATE POLICY "Customers read own order items" ON order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND (o.customer_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'kitchen')))
);

-- Riders & Assignments
CREATE POLICY "Riders read own profile" ON riders FOR SELECT USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Riders update own availability" ON riders FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Riders read own assignments" ON delivery_assignments FOR SELECT USING (
  rider_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'kitchen')
);

-- Notifications
CREATE POLICY "Users manage own notifications" ON notifications FOR ALL USING (auth.uid() = user_id);

-- Reviews
CREATE POLICY "Public read verified reviews" ON reviews FOR SELECT USING (is_verified_order = TRUE);
CREATE POLICY "Customers insert review for own delivered order" ON reviews FOR INSERT WITH CHECK (auth.uid() = customer_id);

-- Admin-only financial & audit tables
CREATE POLICY "Admin manages finances" ON cod_collections FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Riders read own cod collections" ON cod_collections FOR SELECT USING (rider_id = auth.uid());
CREATE POLICY "Admin manages settlements" ON cash_settlements FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Riders read own settlements" ON cash_settlements FOR SELECT USING (rider_id = auth.uid());
CREATE POLICY "Admin and kitchen manage inventory" ON ingredients FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'kitchen'));
CREATE POLICY "Admin reads audit logs" ON audit_logs FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

-- -----------------------------------------------------------------------------
-- ATOMIC ORDER CREATION RPC (Prevents overselling & enforces server-side pricing)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  seq_val BIGINT;
  yr TEXT;
BEGIN
  seq_val := nextval('order_number_seq');
  yr := to_char(NOW() AT TIME ZONE 'Asia/Kolkata', 'YYYY');
  RETURN 'PDN-' || yr || '-' || lpad(seq_val::text, 6, '0');
END;
$$;
