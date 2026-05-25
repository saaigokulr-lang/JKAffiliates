ALTER TABLE public.categories
ADD COLUMN IF NOT EXISTS section_id UUID;

ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS section_id UUID;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM information_schema.table_constraints
		WHERE table_schema = 'public'
		  AND table_name = 'categories'
		  AND constraint_name = 'categories_section_id_fkey'
	) THEN
		ALTER TABLE public.categories
		ADD CONSTRAINT categories_section_id_fkey
		FOREIGN KEY (section_id) REFERENCES public.navbar_items(id) ON DELETE SET NULL;
	END IF;
END $$;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM information_schema.table_constraints
		WHERE table_schema = 'public'
		  AND table_name = 'products'
		  AND constraint_name = 'products_section_id_fkey'
	) THEN
		ALTER TABLE public.products
		ADD CONSTRAINT products_section_id_fkey
		FOREIGN KEY (section_id) REFERENCES public.navbar_items(id) ON DELETE SET NULL;
	END IF;
END $$;

UPDATE public.categories AS category_row
SET section_id = navbar_row.id
FROM public.navbar_items AS navbar_row
WHERE category_row.section_id IS NULL
  AND lower(regexp_replace(navbar_row.display_name, '[^a-z0-9]+', '', 'g')) = lower(regexp_replace(category_row.name, '[^a-z0-9]+', '', 'g'));

UPDATE public.products AS product_row
SET section_id = category_row.section_id
FROM public.categories AS category_row
WHERE product_row.section_id IS NULL
  AND product_row.category_id = category_row.id
  AND category_row.section_id IS NOT NULL;
