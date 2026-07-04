-- ========================================================
-- ADD DISCOUNTS AND TIPS
-- Run this script in the Supabase SQL Editor
-- ========================================================

-- 1. Create discount_codes table
CREATE TABLE IF NOT EXISTS public.discount_codes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  store_id TEXT NOT NULL,
  code TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'percent',
  value DECIMAL(10, 2) NOT NULL,
  min_order DECIMAL(10, 2) DEFAULT 0,
  usage_limit INTEGER DEFAULT 999,
  used_count INTEGER DEFAULT 0,
  expires_at DATE,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(store_id, code)
);

-- 2. Add tip and discount_code to orders
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tip DECIMAL(10, 2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS discount_code TEXT;

-- 3. Enable RLS on discount_codes
ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;

-- 4. Create RLS Policies
-- Owners can do anything with their own store codes
CREATE POLICY "discount_codes_select_owner" 
ON public.discount_codes FOR SELECT 
TO authenticated 
USING (auth.uid()::text = store_id);

CREATE POLICY "discount_codes_insert_owner" 
ON public.discount_codes FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "discount_codes_update_owner" 
ON public.discount_codes FOR UPDATE 
TO authenticated 
USING (auth.uid()::text = store_id);

CREATE POLICY "discount_codes_delete_owner" 
ON public.discount_codes FOR DELETE 
TO authenticated 
USING (auth.uid()::text = store_id);

-- Public can read active codes (to apply them in checkout)
CREATE POLICY "discount_codes_select_public" 
ON public.discount_codes FOR SELECT 
TO anon 
USING (active = true);

-- 5. Trigger to increment used_count on discount code when an order is created
CREATE OR REPLACE FUNCTION increment_discount_usage()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.discount_code IS NOT NULL THEN
    UPDATE public.discount_codes
    SET used_count = used_count + 1
    WHERE code = NEW.discount_code AND store_id = NEW.store_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_increment_discount_usage ON public.orders;
CREATE TRIGGER tr_increment_discount_usage
AFTER INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION increment_discount_usage();
