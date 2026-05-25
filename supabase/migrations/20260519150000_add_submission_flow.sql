-- Migration: add_submission_flow
-- Adds the designer/stylist → admin approval pipeline:
--   • submission columns on products (idempotent)
--   • FK: products.owner_user_id → profiles.id  (named products_owner_user_id_fkey)
--   • RLS: designers & stylists can insert their own pending products
--   • RLS: owners can read/update their own rows
--   • RLS: admins can read & update all rows (approve / reject)

-- ─────────────────────────────────────────
-- 0. Extend the user_role enum with any missing values
--    (ALTER TYPE ADD VALUE is idempotent via IF NOT EXISTS)
-- ─────────────────────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'stylist';
    ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'shopper';
    ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'designer';
    ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'admin';
    ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'affiliate';
  END IF;
END $$;

-- ─────────────────────────────────────────
-- 1. Ensure the profiles table exists
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT,
  full_name   TEXT,
  brand_name  TEXT,
  role        TEXT NOT NULL DEFAULT 'shopper',
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ─────────────────────────────────────────
-- 2. Add submission columns to products (all idempotent)
-- ─────────────────────────────────────────
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS owner_user_id    UUID,
  ADD COLUMN IF NOT EXISTS submission_status TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS submitted_at     TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS submission_note  TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at      TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS reviewed_by      UUID;

-- Existing admin-uploaded rows stay approved/active
UPDATE public.products
SET submission_status = 'approved'
WHERE submission_status IS NULL;

-- ─────────────────────────────────────────
-- 3. Add the FK constraint (skip if already present)
-- ─────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE table_schema   = 'public'
      AND table_name     = 'products'
      AND constraint_name = 'products_owner_user_id_fkey'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_owner_user_id_fkey
      FOREIGN KEY (owner_user_id)
      REFERENCES public.profiles(id)
      ON DELETE SET NULL;
  END IF;
END $$;

-- ─────────────────────────────────────────
-- 4. RLS policies on products
-- ─────────────────────────────────────────
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Drop old catch-all policies so we can replace them cleanly
DROP POLICY IF EXISTS "Public can view active products"  ON public.products;
DROP POLICY IF EXISTS "Admins can manage products"       ON public.products;

-- 4a. Public can see approved + active products
CREATE POLICY "Public can view approved active products"
  ON public.products FOR SELECT
  USING (is_active = true AND submission_status = 'approved');

-- 4b. Designers & stylists can INSERT their own products as pending
CREATE POLICY "Creators can submit products"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (
    owner_user_id = auth.uid()
    AND submission_status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
        AND role IN ('designer', 'stylist')
    )
  );

-- 4c. Owners can read their own products (any status)
CREATE POLICY "Owners can view their own products"
  ON public.products FOR SELECT
  TO authenticated
  USING (owner_user_id = auth.uid());

-- 4d. Owners can update their own pending products (e.g. edit before submit)
CREATE POLICY "Owners can update their own pending products"
  ON public.products FOR UPDATE
  TO authenticated
  USING (owner_user_id = auth.uid() AND submission_status = 'pending')
  WITH CHECK (owner_user_id = auth.uid());

-- 4e. Admins can read ALL products (pending, approved, rejected)
CREATE POLICY "Admins can view all products"
  ON public.products FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- 4f. Admins can update any product (approve / reject / edit)
CREATE POLICY "Admins can update any product"
  ON public.products FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- 4g. Admins can insert products directly (bulk upload flow)
CREATE POLICY "Admins can insert products"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- 4h. Admins can delete products
CREATE POLICY "Admins can delete products"
  ON public.products FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ─────────────────────────────────────────
-- 5. Auto-create a profile row when a new user signs up
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'shopper')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
