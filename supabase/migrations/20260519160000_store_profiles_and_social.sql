-- Migration: store_profiles_and_social
-- Adds store branding fields to profiles, creates store_follows and product_likes tables.

-- ─────────────────────────────────────────
-- 1. Extend profiles with store branding
-- ─────────────────────────────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS store_banner_url   TEXT,
  ADD COLUMN IF NOT EXISTS store_logo_url     TEXT,
  ADD COLUMN IF NOT EXISTS social_links       JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS store_category     TEXT DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS music_playlist     JSONB DEFAULT '[]'::jsonb;

-- ─────────────────────────────────────────
-- 2. store_follows  (Inspire / Inspired)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.store_follows (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  creator_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at   TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE (follower_id, creator_id)
);

ALTER TABLE public.store_follows ENABLE ROW LEVEL SECURITY;

-- Anyone can see follow counts (used for store pages)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='store_follows' AND policyname='Public can view follows') THEN
    CREATE POLICY "Public can view follows" ON public.store_follows FOR SELECT USING (true);
  END IF;
END $$;

-- Authenticated users can follow/unfollow
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='store_follows' AND policyname='Users can manage their own follows') THEN
    CREATE POLICY "Users can manage their own follows" ON public.store_follows
      FOR ALL TO authenticated USING (follower_id = auth.uid()) WITH CHECK (follower_id = auth.uid());
  END IF;
END $$;

-- ─────────────────────────────────────────
-- 3. product_likes
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.product_likes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE (user_id, product_id)
);

ALTER TABLE public.product_likes ENABLE ROW LEVEL SECURITY;

-- Anyone can see like counts
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='product_likes' AND policyname='Public can view likes') THEN
    CREATE POLICY "Public can view likes" ON public.product_likes FOR SELECT USING (true);
  END IF;
END $$;

-- Authenticated users can like/unlike their own rows
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='product_likes' AND policyname='Users can manage their own likes') THEN
    CREATE POLICY "Users can manage their own likes" ON public.product_likes
      FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

-- ─────────────────────────────────────────
-- 4. creator_storefronts view (idempotent)
--    The store/[id] page queries this view.
-- ─────────────────────────────────────────
CREATE OR REPLACE VIEW public.creator_storefronts AS
SELECT
  p.id,
  p.email,
  p.full_name,
  p.brand_name,
  p.about,
  p.role,
  p.city,
  p.country,
  p.store_logo_url,
  p.store_banner_url,
  p.social_links,
  p.store_category,
  p.music_playlist,
  (SELECT COUNT(*) FROM public.store_follows sf WHERE sf.creator_id = p.id) AS follower_count
FROM public.profiles p
WHERE p.role IN ('designer', 'stylist', 'affiliate');

GRANT SELECT ON public.creator_storefronts TO anon, authenticated;
