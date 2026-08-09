# Prompt — Add "Import link" flow to the designer/affiliate dashboard

Copy everything below the line into Claude in VS Code.

---

## Context

This is the JKaffiliates Next.js App Router + Supabase repo. Read these files before writing any code:

- `components/AddBundleForm.tsx` — the add-item / add-bundle form on the designer + affiliate dashboards. It already has a tab strip with `mode: "manual" | "excel"` (tabs rendered ~line 525, excel branch ~line 663). It uploads media via `uploadMediaFiles(uid, mediaFiles)` and inserts into `products` with `owner_user_id`, `is_main_look`, `accessories[]`, `status:"published"`, `is_active:false`, `submission_status:"pending"`.
- `components/AdminImportLinkPanel.tsx` — the existing paste-a-link AI scraper UI (preview → import as draft).
- `app/api/admin/import-product/route.ts` — the scraper endpoint. Accepts `{ url }` / `{ urls[] }` / `{ url, preview: true }`, calls `scrapeProduct` from `lib/scrapers`, writes drafts.
- `lib/scrapers/index.ts` and `lib/scrapers/sites/*` — Amazon, Flipkart, Meesho, Nykaa scrapers, returning `ScrapedProduct` (title, price, priceAnchor, rating, reviewsCount, images, thumbnail, affiliateUrl, category, warnings...).
- `components/AdminPendingPanel.tsx` and `app/admin/pending/page.tsx` — the admin approve/reject queue.
- `components/CreatorDashboard.tsx` — the dashboard shell that renders the form.

Do not rewrite the scraper. Reuse it.

## What to build

### 1. A third tab: "Import link"

In `AddBundleForm.tsx`, extend `mode` to `"manual" | "excel" | "link"` and add an **IMPORT LINK** tab next to MANUAL FORM and EXCEL IMPORT. Same visual language as the existing tabs (`jk-tab`, uppercase, letter-spaced, thin underline on active). Both entry points get it:

- **Add an individual item** → Import link shows **exactly one** import window.
- **Add a complete look (bundle)** → Import link first asks **"Number of items"** (numeric input, 1–10). On confirm, render **that many** import windows, plus one additional **Complete bundle look** window at the bottom.

Changing the number after windows exist should add/remove windows from the end without wiping already-filled ones. Confirm before destroying filled windows.

### 2. What one import window contains

Each window is a card with two halves, matching the sketch:

- **Left half — designer's AI-generated image.** File input (image/video, reuse the existing `MediaGridHoisted` / `MediaFile` pattern and `uploadMediaFiles`). This is the image the shopper sees on the storefront card.
- **Right half — the original product, pulled by the scraper.** A product-link input plus a **Fetch** button. On fetch, call the scraper and render the returned original thumbnail, title, price (₹ with strike-through anchor when discounted), rating stars, and review count — read-only, straight from `ScrapedProduct`. Show `warnings[]` and missing fields inline, and allow the designer to hand-correct title / price / category before submitting.

Below the two halves: a thin line linking them, and the item label (the sketch's "skirt", "shoe"). Keep the card in the existing editorial style — cream `var(--cream)`, ink `var(--ink)`, serif italic headings, uppercase micro-labels, hairline borders, no rounded corners, no drop shadows.

The **Complete bundle look** window at the bottom is image-only (no scrape): upload of the full assembled outfit render, plus bundle title, category, badge, and total bundle price. This becomes the `is_main_look` row.

### 3. Wire the scraper to the creator dashboard

The scraper currently only serves `/admin/import`. Make it work for a signed-in designer/affiliate:

- Add `app/api/creator/import-product/route.ts` (or gate the existing route by role — pick one and say why). It must:
  - Require an authenticated session and resolve `owner_user_id` from it, never from the request body.
  - Support `preview: true` for scrape-without-insert, so the Fetch button never writes to the DB.
  - On submit, insert with `owner_user_id`, `submission_status: "pending"`, `submitted_at`, `is_active: false` — identical to what `AddBundleForm` already does on manual submit, so the existing pending queue picks the rows up with no changes.
  - Persist the scraped provenance: source URL, canonical URL, affiliate URL, scraped original image, scraped price, rating, reviews count. Add columns/migration if they don't exist (`source_url`, `original_image_url`, `scraped_price`, `scraped_rating`, `scraped_reviews_count`, `ai_image_url`) under `supabase/migrations/`.
  - Rate-limit / cap at 10 URLs per request and handle scraper failure per item without failing the whole bundle.
- On bundle submit, insert accessories first, then the main-look row with `accessories: [ids]` and `is_main_look: true` — same order the manual path uses.

### 4. Admin approve / reject

The submitted items must land in the admin pending queue (`AdminPendingPanel`) showing, per item: the designer's AI image and the scraped original image side by side, the scraped price/rating, the product link, and the parent bundle grouping. Give the admin **Approve** and **Reject** (with a reason) per item and an approve-whole-bundle action. Approve sets `is_active: true` and `submission_status: "approved"`; reject sets `"rejected"` with the reason so the designer's "Needs changes" card can show it. Reuse whatever approve/reject mutation already exists there rather than inventing a second one.

## Constraints

- Only touch `AddBundleForm.tsx`, the new API route, the migration, and `AdminPendingPanel.tsx`. Do not restyle the rest of the dashboard.
- Keep the existing MANUAL FORM and EXCEL IMPORT paths working exactly as they do now.
- No new UI dependencies. Match the existing `jk-*` class names and CSS variables.
- TypeScript strict, no `any`. Run `npm run lint` and `npx tsc --noEmit` when done.
- Validate: URL must be a supported domain, number of items 1–10, AI image required per window, link required per window.

## Deliverable

Before writing code, give me a short plan: files you'll change, the new component tree for the import-link panel, the exact DB columns you're adding, and anything in my spec that conflicts with what's already in the repo. Then implement it.
