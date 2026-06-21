# JK Affiliates — Free Price/Rating Automation + Docker Plan

*A zero-budget roadmap for a student. Honest about what's free, what's fragile, and what to learn.*

---

## 1. What you asked for

1. **Auto-update price + rating** for every product (from Amazon, Meesho, Flipkart, Nykaa — anywhere you put an affiliate link), so:
   - users see real, current prices and ratings (no stale/fake numbers = no broken trust),
   - designers who upload products can't fake the price,
   - you stop manually checking and editing prices.
2. **Containerize the app in Docker** so it's reliable as it grows — and learn Docker along the way.
3. Everything **free**, because you're a student and the site will be public.

---

## 2. The honest reality (read this first)

There is **no single free API that scrapes "any link."** Here's the real landscape as of 2026:

| Platform | Official API? | Free? | Notes |
|---|---|---|---|
| **Amazon** | Creators API (replaced PA‑API, retired May 2026) | Free *but locked* | Needs **10 sales in 30 days** before access. Hardest to scrape (aggressive bot-blocking). |
| **Meesho** | None, ever | — | Only third-party scrapers. Moderately scrapeable. |
| **Flipkart / Myntra / Ajio** | Closed to new affiliates | — | Third-party scrapers only. |
| **Nykaa / others** | None | — | Third-party scrapers only. |

So "free + reliable + every site" doesn't fully exist. **But** a free setup that works at *student scale* (a few hundred products, refreshed every day or two) absolutely does. We just have to be smart and honest about the limits.

---

## 3. The free stack (each need → a free tool)

| Need | Free tool | Free limit | Already using? |
|---|---|---|---|
| Website hosting | **Vercel** (Next.js) | Generous hobby tier | ✅ Yes |
| Database + auth | **Supabase** | 500MB DB, 50k users | ✅ Yes |
| Scheduled scraper (compute) | **GitHub Actions** | **Unlimited** on public repos | ⬜ Add |
| Scraper engine | **Playwright** (self-hosted, runs in Actions) | Free (it's a library) | ⬜ Add |
| Backup scraper for tough sites | **Scrapingdog / ScraperAPI free tier** | ~1,000 req/month each | ⬜ Optional |
| Always-on container host (for Docker) | **Oracle Cloud Always Free** or **Google Cloud Run** | 24/7 free VM / scale-to-zero | ⬜ Later |

> **Do this first:** Apply for the **[GitHub Student Developer Pack](https://education.github.com/pack)**. It's free for students and includes DigitalOcean credit, free domains, and other hosting perks. It removes most "I can't pay" blockers at once.

---

## 4. How the auto-updater works (the architecture)

The core idea: **never trust a typed-in price.** Fetch the truth on a schedule, store it, and show it with a "verified X ago" badge.

```
                 ┌─────────────────────────────┐
   every 12–24h  │   GitHub Actions (cron)      │   ← free compute, no server
   ───────────►  │   runs the "price-refresh"   │
                 │   worker (Node + Playwright) │
                 └───────────────┬──────────────┘
                                 │ 1. read products + their links
                                 ▼
                 ┌─────────────────────────────┐
                 │   Supabase (products table)  │
                 └───────────────┬──────────────┘
                                 │ 2. for each link, fetch real
                                 ▼   price / rating / reviews / stock
                 ┌─────────────────────────────┐
                 │  Amazon / Meesho / Flipkart  │
                 └───────────────┬──────────────┘
                                 │ 3. write back + log history
                                 ▼
                 ┌─────────────────────────────┐
                 │  products  +  price_history  │
                 └───────────────┬──────────────┘
                                 │ 4. page reads live from DB
                                 ▼
                 ┌─────────────────────────────┐
                 │  Next.js page on Vercel      │
                 │  "₹2,499 · verified 3h ago"  │
                 └─────────────────────────────┘
```

**Why this kills fake clicks / broken trust:**
- Every displayed number came from the real product page, with a timestamp.
- A designer can upload a link, but the *price/rating shown is whatever we fetched* — not what they typed.
- If a fetch fails or the item is out of stock, we flag it instead of showing a stale price.
- `price_history` lets you show "▼ dropped ₹300 this week," which is a genuine trust/marketing win.

---

## 5. Database changes needed

Your `products` table already has `price`, `discount_price`, `price_anchor`, `rating`, `review_count`, and `amazon_link` (which already holds the source URL). We add a few bookkeeping columns plus a history table:

```sql
-- New columns on products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS source_platform   TEXT,         -- 'amazon' | 'meesho' | 'flipkart' | ...
  ADD COLUMN IF NOT EXISTS in_stock          BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS price_checked_at  TIMESTAMPTZ,  -- when we last verified
  ADD COLUMN IF NOT EXISTS last_check_status TEXT;         -- 'ok' | 'failed' | 'unavailable'

-- New history table (one row per check, for trends + transparency)
CREATE TABLE IF NOT EXISTS public.price_history (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id    UUID REFERENCES public.products(id) ON DELETE CASCADE,
  price         NUMERIC,
  discount_price NUMERIC,
  rating        NUMERIC,
  review_count  INTEGER,
  in_stock      BOOLEAN,
  checked_at    TIMESTAMPTZ DEFAULT now()
);
```

(There are currently a couple of duplicate-ish columns — `rating` vs `ratings`, `review_count` vs `reviews_count`. Worth cleaning up so the updater writes to one canonical field. We can do that safely as part of step 1.)

---

## 6. Fetching the data for free (per platform, with honesty)

The worker detects the platform from the URL and picks a strategy:

1. **Primary (free): Playwright in GitHub Actions.** Opens the real product page in a headless browser and reads the price/rating from the HTML. Free compute, no API key. Works well for **Meesho, Flipkart, Nykaa**. Fragile when sites change their layout — so we write small, isolated "parsers" per site that are easy to fix.
2. **Amazon is the hard one.** It blocks headless browsers aggressively. Realistic free options:
   - Use a **free-tier scraping API** (Scrapingdog or ScraperAPI, ~1,000 free requests/month) *only for Amazon links*. 1,000/month covers a small catalog refreshed every few days.
   - Or wait until you qualify for Amazon's free **Creators API** (after 10 sales) and switch Amazon over to that.
3. **Politeness + safety:** low request rate, cache results, respect each site. Scraping lives in a legal grey area (against most sites' terms), so we keep volume tiny and never hammer them. For a small student project this is low-risk, but it's the honest trade-off of the free path.

**The honest limit:** free tiers are small (hundreds of lookups/month) and self-hosted scrapers break when sites change. The design handles this gracefully (flag failures, keep last good value, alert you), but it means occasional maintenance — which is also great Docker/coding practice.

---

## 7. Where Docker fits (and what you'll learn)

Docker packages the worker (and optionally the app) into a **container** — a reproducible box that runs the same on your laptop and on any server. Why it matters here:

- As the app grows, "it works on my machine" stops being good enough. A container fixes the Node version, Playwright, and system libraries in one image.
- The price-refresh worker is the **perfect first thing to containerize** — small, self-contained, and a real use case.

**What you'll learn, in order:**
1. `Dockerfile` — how to build an image (we'll write one for the worker).
2. `docker build` / `docker run` — build and run it locally.
3. `docker compose` — run the worker + a local Postgres together for testing.
4. Volumes, env vars, logs — the day-to-day basics.
5. Deploying a container to a free host.

**Free places to actually run a container 24/7:**
- **Oracle Cloud "Always Free"** — a genuinely free ARM VM (up to 4 cores / 24 GB RAM). Install Docker, run your containers forever. Best for learning + always-on.
- **Google Cloud Run** — Docker-native, scales to zero, has a free monthly tier. Great for a worker that runs on a schedule.
- **Fly.io / Render** — small free allowances (Render free sleeps when idle).

> Note: your **website itself doesn't need Docker** — Vercel already hosts it free. And the scheduled scraper can run on **GitHub Actions without Docker at all**. So Docker here is mostly for *learning* and for making the worker portable. That's a perfectly good reason — just want you to know you're not blocked on it.

---

## 8. Suggested roadmap (phased, each step shippable)

**Phase 1 — Make data trustworthy (no Docker yet)**
1. Clean up the duplicate rating/review columns; add the 4 new columns + `price_history` table.
2. Write the price-refresh worker (Node + TypeScript), starting with **one** platform you use most (Meesho or Flipkart — easier than Amazon).
3. Run it locally against 2–3 real products; confirm it updates Supabase correctly.
4. Add the **"verified X ago"** badge + out-of-stock handling to the product/bundle page.

**Phase 2 — Automate it (still free)**
5. Move the worker into a **GitHub Actions** scheduled workflow (cron). Now it runs itself daily.
6. Add Amazon via a free-tier scraping API as a fallback.
7. On designer upload: validate the URL + fetch real data immediately, so nothing fake ever gets saved.

**Phase 3 — Learn Docker + harden**
8. Write a `Dockerfile` for the worker; run it locally with `docker run`.
9. Add `docker compose` with a local Postgres for safe testing.
10. (Optional) Deploy the container to Oracle Cloud Free or Cloud Run for always-on runs.
11. Add price-drop history UI ("▼ ₹300 this week") — turns trust into a selling point.

---

## 9. Risks & honest caveats

- **Free scraping is small-scale and breaks sometimes.** Fine for a student catalog; plan to do occasional fixes. If the catalog gets big, you'll eventually need a paid API or your own proxies.
- **Amazon is the weakest link for free.** Best solved by qualifying for their free Creators API (after sales) rather than fighting their bot-blocking.
- **Terms of service:** scraping is against most sites' ToS. Low volume + politeness keeps risk low, but it's a real trade-off of going free.
- **Docker isn't strictly required** to ship this for free — it's for learning and portability. Don't let it block Phase 1.

---

## 10. Recommended next step

Start with **Phase 1, step 1–2**: add the DB columns + history table, and build a small price-refresh worker for **one** platform so you can see a real product's price update itself. Tell me which platform most of your links are from (Meesho and Flipkart are the easiest to start with), and I'll build that proof-of-concept with you and explain each part.