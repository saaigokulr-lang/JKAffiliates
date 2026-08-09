-- Provenance for products created through the paste-a-link importer.
--
-- The creator dashboard's "Import link" flow pairs two images per product: the
-- designer's own AI-generated render (what the shopper sees on the storefront
-- card) and the original marketplace photo the scraper pulled (what the admin
-- reviews it against). The scraped_* columns keep an immutable record of what
-- the scraper actually returned, so hand-corrections to name/price/rating stay
-- separate from the source-of-truth reading.

ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS source_url TEXT,
ADD COLUMN IF NOT EXISTS original_image_url TEXT,
ADD COLUMN IF NOT EXISTS ai_image_url TEXT,
ADD COLUMN IF NOT EXISTS scraped_price NUMERIC,
ADD COLUMN IF NOT EXISTS scraped_rating NUMERIC,
-- TEXT rather than INTEGER to match the existing products.reviews_count, which
-- stores site-formatted counts like "1,234".
ADD COLUMN IF NOT EXISTS scraped_reviews_count TEXT;

-- The admin review queue groups a submission by its main-look row, so it reads
-- accessories -> parent constantly. Without this the queue degrades to a scan
-- once a designer has more than a handful of submissions.
CREATE INDEX IF NOT EXISTS products_accessories_gin_idx
ON public.products USING GIN (accessories);
