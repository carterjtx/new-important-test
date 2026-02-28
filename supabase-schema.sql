-- CreatorDrop — Complete Supabase Database Schema
-- Run this in the Supabase SQL Editor to set up all tables, indexes, and RLS policies.

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- CREATORS TABLE
-- ============================================================
CREATE TABLE creators (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  bio TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro')),
  theme_name TEXT NOT NULL DEFAULT 'minimal' CHECK (theme_name IN ('minimal', 'bold', 'sunset', 'night', 'forest')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_creators_username ON creators(username);
CREATE INDEX idx_creators_stripe_customer ON creators(stripe_customer_id);
CREATE INDEX idx_creators_email ON creators(email);

ALTER TABLE creators ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Creators can read own data" ON creators
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Creators can update own data" ON creators
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Public can read creator profiles" ON creators
  FOR SELECT USING (true);

CREATE POLICY "Insert own creator profile" ON creators
  FOR INSERT WITH CHECK (auth.uid() = id);

-- ============================================================
-- PRODUCTS TABLE
-- ============================================================
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  creator_id UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  long_description TEXT DEFAULT '',
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL DEFAULT '',
  file_size BIGINT DEFAULT 0,
  cover_image_url TEXT DEFAULT '',
  preview_file_url TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Other' CHECK (category IN ('Template', 'Audio', 'eBook', 'Software', 'Art', 'Other')),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_pay_what_you_want BOOLEAN NOT NULL DEFAULT FALSE,
  minimum_price NUMERIC(10,2) DEFAULT 0,
  download_limit_per_purchase INTEGER NOT NULL DEFAULT 3,
  sales_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(creator_id, slug)
);

CREATE INDEX idx_products_creator ON products(creator_id);
CREATE INDEX idx_products_published ON products(is_published);
CREATE INDEX idx_products_slug ON products(creator_id, slug);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Creators can CRUD own products" ON products
  FOR ALL USING (auth.uid() = creator_id);

CREATE POLICY "Public can read published products" ON products
  FOR SELECT USING (is_published = true);

-- ============================================================
-- SALES TABLE
-- ============================================================
CREATE TABLE sales (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  bundle_id UUID DEFAULT NULL,
  creator_id UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  buyer_email TEXT NOT NULL,
  buyer_country TEXT DEFAULT '',
  gross_amount NUMERIC(10,2) NOT NULL,
  platform_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  net_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount_code TEXT DEFAULT '',
  stripe_session_id TEXT,
  stripe_payment_intent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sales_creator ON sales(creator_id);
CREATE INDEX idx_sales_product ON sales(product_id);
CREATE INDEX idx_sales_date ON sales(created_at);
CREATE INDEX idx_sales_stripe_session ON sales(stripe_session_id);

ALTER TABLE sales ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Creators can read own sales" ON sales
  FOR SELECT USING (auth.uid() = creator_id);

CREATE POLICY "Service role can insert sales" ON sales
  FOR INSERT WITH CHECK (true);

-- ============================================================
-- DOWNLOAD TOKENS TABLE
-- ============================================================
CREATE TABLE download_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  token TEXT NOT NULL UNIQUE,
  sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  download_count INTEGER NOT NULL DEFAULT 0,
  max_downloads INTEGER NOT NULL DEFAULT 3,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_download_tokens_token ON download_tokens(token);
CREATE INDEX idx_download_tokens_sale ON download_tokens(sale_id);

ALTER TABLE download_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role manages download tokens" ON download_tokens
  FOR ALL USING (true);

-- ============================================================
-- CREATOR LINKS TABLE
-- ============================================================
CREATE TABLE creator_links (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  creator_id UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  icon TEXT DEFAULT 'website',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_creator_links_creator ON creator_links(creator_id);

ALTER TABLE creator_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Creators can CRUD own links" ON creator_links
  FOR ALL USING (auth.uid() = creator_id);

CREATE POLICY "Public can read creator links" ON creator_links
  FOR SELECT USING (true);

-- ============================================================
-- DISCOUNT CODES TABLE
-- ============================================================
CREATE TABLE discount_codes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  creator_id UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC(10,2) NOT NULL CHECK (discount_value > 0),
  applies_to TEXT NOT NULL DEFAULT 'all',
  product_ids UUID[] DEFAULT '{}',
  max_uses INTEGER DEFAULT NULL,
  current_uses INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ DEFAULT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(creator_id, code)
);

CREATE INDEX idx_discount_codes_creator ON discount_codes(creator_id);
CREATE INDEX idx_discount_codes_code ON discount_codes(creator_id, code);

ALTER TABLE discount_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Creators can CRUD own discount codes" ON discount_codes
  FOR ALL USING (auth.uid() = creator_id);

CREATE POLICY "Public can read active discount codes" ON discount_codes
  FOR SELECT USING (is_active = true);

-- ============================================================
-- BUNDLES TABLE
-- ============================================================
CREATE TABLE bundles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  creator_id UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT DEFAULT '',
  bundle_price NUMERIC(10,2) NOT NULL CHECK (bundle_price >= 0.99),
  product_ids UUID[] NOT NULL DEFAULT '{}',
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  sales_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(creator_id, slug)
);

CREATE INDEX idx_bundles_creator ON bundles(creator_id);

ALTER TABLE bundles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Creators can CRUD own bundles" ON bundles
  FOR ALL USING (auth.uid() = creator_id);

CREATE POLICY "Public can read published bundles" ON bundles
  FOR SELECT USING (is_published = true);

-- ============================================================
-- TIPS TABLE
-- ============================================================
CREATE TABLE tips (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  creator_id UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  tipper_email TEXT NOT NULL,
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 1.00),
  stripe_session_id TEXT,
  stripe_payment_intent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tips_creator ON tips(creator_id);

ALTER TABLE tips ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Creators can read own tips" ON tips
  FOR SELECT USING (auth.uid() = creator_id);

CREATE POLICY "Service role can insert tips" ON tips
  FOR INSERT WITH CHECK (true);

-- ============================================================
-- PAGE VIEW LOGS TABLE
-- ============================================================
CREATE TABLE page_view_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  creator_id UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  ip_hash TEXT NOT NULL,
  viewed_at DATE NOT NULL DEFAULT CURRENT_DATE,
  UNIQUE(creator_id, ip_hash, viewed_at)
);

CREATE INDEX idx_page_views_creator ON page_view_logs(creator_id);
CREATE INDEX idx_page_views_date ON page_view_logs(viewed_at);

ALTER TABLE page_view_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Creators can read own page views" ON page_view_logs
  FOR SELECT USING (auth.uid() = creator_id);

CREATE POLICY "Service role can insert page views" ON page_view_logs
  FOR INSERT WITH CHECK (true);

-- ============================================================
-- STORAGE BUCKETS
-- ============================================================
-- Run these via Supabase dashboard or API:
-- 1. Create private bucket: "product-files" (private, 500MB max)
-- 2. Create public bucket: "product-previews" (public, 50MB max)
-- 3. Create public bucket: "avatars" (public, 5MB max)
-- 4. Create public bucket: "cover-images" (public, 10MB max)

-- ============================================================
-- HELPER FUNCTIONS
-- ============================================================

-- Function to increment sales count
CREATE OR REPLACE FUNCTION increment_sales_count(p_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE products SET sales_count = sales_count + 1 WHERE id = p_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to increment bundle sales count
CREATE OR REPLACE FUNCTION increment_bundle_sales_count(b_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE bundles SET sales_count = sales_count + 1 WHERE id = b_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to increment discount code usage
CREATE OR REPLACE FUNCTION increment_discount_usage(d_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE discount_codes SET current_uses = current_uses + 1 WHERE id = d_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to increment download count
CREATE OR REPLACE FUNCTION increment_download_count(t_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE download_tokens SET download_count = download_count + 1 WHERE id = t_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER creators_updated_at
  BEFORE UPDATE ON creators
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER bundles_updated_at
  BEFORE UPDATE ON bundles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
