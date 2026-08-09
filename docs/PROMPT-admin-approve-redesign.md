# Prompt — Redesign the admin approve/reject page to the split-comparison layout

Copy everything below the line into Claude in VS Code.

---

## Context

JKaffiliates repo. The file to change is `components/AdminPendingPanel.tsx` (rendered at `app/admin/pending/page.tsx`). Read it fully first — do not rewrite it from scratch, restructure the render layer only.

What already exists and must be kept working:

- `PendingRow` type, including the provenance columns `source_url`, `source_platform`, `original_image_url`, `ai_image_url`, `scraped_price`, `scraped_rating`, `scraped_reviews_count`, plus the `provenanceAvailable` fallback that re-runs the select without them when the migration isn't applied.
- The `groups` memo that pairs a `is_main_look` row with the accessory rows listed in its `accessories[]` array.
- The `approve(ids[])` / `reject(ids[])` mutations, the PENDING / APPROVED / REJECTED tab filter, the auth guards, `MediaStrip`, and the `jk-*` classes from `JKStyles`.

## The layout I want

Currently each submission renders as a vertical stack: main look on top, then each accessory as its own row with its own Approve/Reject. Change the whole group to read as **one reviewable sheet**, in this order:

### Per accessory product — a split comparison row

One row per product, three zones across the full card width:

**Left zone — what the creator made.**
- The creator's AI-generated image (`ai_image_url`, falling back to `media_gallery` / `thumbnail_url` / `media_url`), roughly 160–180px wide, 4:5 aspect, no border radius.
- Directly beside it (not below): the product link as a short underlined `PRODUCT LINK ↗` label with a thin horizontal rule running from the image toward it, exactly like the connector line in the sketch.
- The item label under the image — the short title ("skirt", "shoe").

**Middle zone — deliberate empty space.** A flexible gutter, minimum 80px, with a single hairline vertical divider (`1px solid var(--mist)`) running the height of the row. This separation is the point of the design; don't collapse it.

**Right zone — the original product, scraped from that link.**
- The original marketplace image (`original_image_url`) at the same size as the left image, with a small `ORIGINAL · AMAZON` (or whatever `source_platform` says) eyebrow above it.
- Beside that image, stacked: the `SOURCE LINK ↗` label with the same connector rule, then price (`₹` + `scraped_price`, with `price_anchor`/`discount_price` struck through when present), then the star rating (`scraped_rating`) and review count (`scraped_reviews_count`), then category and badge.
- Below those: the full scraped title and short title, small, in the serif face.

Render this row for **every** product in the submission, however many the creator imported. No per-product Approve/Reject buttons — remove them from accessory rows.

If `original_image_url` is null (manual entry, or the scrape failed), show a bordered placeholder reading "Not scraped" in the right zone rather than collapsing the row — the comparison must stay visually symmetrical.

### At the bottom — the main look

After all the product rows, separated by a solid `1px solid var(--ink)` rule:

- The bundle's main-look image, larger than the item thumbnails (about 240px wide), left-aligned.
- Beside it: the bundle title in the serif italic display face, the `COMPLETE LOOK · N PRODUCTS` eyebrow, the total bundle price, category, and the submitter line (creator name / brand, role, submitted timestamp).

### Below the main look — the decision

A single action bar, right-aligned, containing **APPROVE** (filled ink) and **REJECT** (ghost outline). These act on the whole group: `[main.id, ...children.map(c => c.id)]`. Reject opens the existing note field inline and passes the reason through to `submission_note`.

Keep a per-product reject as a small text-only `Reject this item` link inside each product row, so an admin can drop one bad item without killing the look — but the primary buttons live only at the bottom.

Standalone (non-bundle) submissions use the same split row, then the action bar directly under it, with no main-look block.

## Style

Match the existing editorial system exactly: `var(--cream)` / `var(--ink)` / `var(--mist)` / `var(--stone)`, serif display for titles, uppercase letter-spaced micro-labels (`jk-eyebrow`), hairline borders, square corners, no shadows, no rounded buttons. Use the existing `jk-btn` and `jk-btn-ghost`.

Responsive: below ~900px the three zones stack vertically — creator image + link, then a horizontal hairline instead of the vertical divider, then the original image + details. The action bar stays at the bottom, full width.

## Constraints

- Only `components/AdminPendingPanel.tsx` (and a small sub-component file if the row grows past ~120 lines). No schema changes, no new API routes, no new dependencies.
- Do not change `approve()` / `reject()` semantics, the tab filtering, the legacy `status` fallback, or the provenance-column fallback.
- Every image must keep its existing `eslint-disable @next/next/no-img-element` comment or use the same pattern.
- TypeScript strict, no `any`. Run `npm run lint` and `npx tsc --noEmit` when done.

## Deliverable

First give me a short plan: the new component tree for a group, which existing blocks you're deleting vs. moving, and anything in this spec that fights the current data model. Then implement it.
