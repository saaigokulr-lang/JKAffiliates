CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS sku TEXT,
ADD COLUMN IF NOT EXISTS short_title TEXT,
ADD COLUMN IF NOT EXISTS discount_price NUMERIC,
ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR',
ADD COLUMN IF NOT EXISTS stock_quantity INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS image_urls TEXT[],
ADD COLUMN IF NOT EXISTS thumbnail_url TEXT,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published',
ADD COLUMN IF NOT EXISTS missing_fields TEXT[],
ADD COLUMN IF NOT EXISTS is_main_look BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS focal_x NUMERIC DEFAULT 50,
ADD COLUMN IF NOT EXISTS focal_y NUMERIC DEFAULT 50,
ADD COLUMN IF NOT EXISTS zoom_level NUMERIC DEFAULT 1,
ADD COLUMN IF NOT EXISTS category_id UUID;

ALTER TABLE public.products
ALTER COLUMN is_active SET DEFAULT TRUE;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM information_schema.table_constraints
		WHERE table_schema = 'public'
		  AND table_name = 'products'
		  AND constraint_name = 'products_sku_key'
	) THEN
		ALTER TABLE public.products ADD CONSTRAINT products_sku_key UNIQUE (sku);
	END IF;
END $$;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM information_schema.table_constraints
		WHERE table_schema = 'public'
		  AND table_name = 'products'
		  AND constraint_name = 'products_category_id_fkey'
	) THEN
		ALTER TABLE public.products
		ADD CONSTRAINT products_category_id_fkey
		FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;
	END IF;
END $$;

UPDATE public.products
SET status = COALESCE(status, 'published'),
	is_active = COALESCE(is_active, TRUE)
WHERE status IS NULL OR is_active IS NULL;

ALTER TABLE public.categories
ADD COLUMN IF NOT EXISTS slug TEXT;

UPDATE public.categories
SET slug = COALESCE(slug, regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g'))
WHERE slug IS NULL OR slug = '';

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM information_schema.table_constraints
		WHERE table_schema = 'public'
		  AND table_name = 'categories'
		  AND constraint_name = 'categories_slug_key'
	) THEN
		ALTER TABLE public.categories ADD CONSTRAINT categories_slug_key UNIQUE (slug);
	END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.navbar_items (
	id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
	display_name TEXT NOT NULL,
	link_path TEXT NOT NULL,
	category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
	order_index INTEGER NOT NULL DEFAULT 0,
	is_visible BOOLEAN NOT NULL DEFAULT TRUE,
	created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.navbar_items ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'navbar_items' AND policyname = 'Public can view navbar items'
	) THEN
		CREATE POLICY "Public can view navbar items" ON public.navbar_items
			FOR SELECT USING (is_visible = TRUE);
	END IF;
END $$;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'navbar_items' AND policyname = 'Admins can manage navbar items'
	) THEN
		CREATE POLICY "Admins can manage navbar items" ON public.navbar_items
			FOR ALL USING (auth.role() = 'authenticated');
	END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.product_bundles (
	main_product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
	accessory_product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
	created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
	PRIMARY KEY (main_product_id, accessory_product_id)
);

ALTER TABLE public.product_bundles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_bundles' AND policyname = 'Public can view product bundles'
	) THEN
		CREATE POLICY "Public can view product bundles" ON public.product_bundles
			FOR SELECT USING (TRUE);
	END IF;
END $$;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_bundles' AND policyname = 'Admins can manage product bundles'
	) THEN
		CREATE POLICY "Admins can manage product bundles" ON public.product_bundles
			FOR ALL USING (auth.role() = 'authenticated');
	END IF;
END $$;

ALTER TABLE public.analytics
ADD COLUMN IF NOT EXISTS source TEXT;

DO $$
BEGIN
	IF EXISTS (
		SELECT 1 FROM information_schema.table_constraints
		WHERE table_schema = 'public'
		  AND table_name = 'analytics'
		  AND constraint_name = 'analytics_event_type_check'
	) THEN
		ALTER TABLE public.analytics DROP CONSTRAINT analytics_event_type_check;
	END IF;
END $$;

ALTER TABLE public.analytics
ADD CONSTRAINT analytics_event_type_check CHECK (event_type IN ('page_view', 'buy_click', 'bundle_view'));

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-media', 'product-media', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public can view product media'
	) THEN
		CREATE POLICY "Public can view product media" ON storage.objects
			FOR SELECT USING (bucket_id = 'product-media');
	END IF;
END $$;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Admins can upload product media'
	) THEN
		CREATE POLICY "Admins can upload product media" ON storage.objects
			FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-media');
	END IF;
END $$;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Admins can update product media'
	) THEN
		CREATE POLICY "Admins can update product media" ON storage.objects
			FOR UPDATE TO authenticated USING (bucket_id = 'product-media') WITH CHECK (bucket_id = 'product-media');
	END IF;
END $$;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Admins can delete product media'
	) THEN
		CREATE POLICY "Admins can delete product media" ON storage.objects
			FOR DELETE TO authenticated USING (bucket_id = 'product-media');
	END IF;
END $$;
