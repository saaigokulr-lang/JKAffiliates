# Price & Rating Refresh Worker

Automatically keeps each product's **price, MRP, rating, review count, and stock**
up to date by reading the real product page behind your affiliate link, then
writing verified numbers back to Supabase (with a `price_history` log).

Built to run **free** on GitHub Actions on a schedule. No server required.

---

## What it does (each run)

1. Loads active products from Supabase, **stalest first**.
2. Follows the short affiliate link (amzn.to, fktr.in, …) to the real product URL.
3. Fetches the page (direct, or via ScraperAPI for Amazon).
4. Reads price / rating / reviews / stock from the page (JSON-LD → site selectors → fallback).
5. Updates `products` and inserts a `price_history` row.

It only re-checks a product once it's "stale" (Amazon every ~60h, others ~20h)
and caps paid ScraperAPI calls per run, so it stays inside free limits.

---

## 1. Test it locally (optional but recommended)

```bash
cd workers/price-refresh
npm install
cp .env.example .env        # then fill in the values (see below)
npm run test:parse          # checks the number-parsing logic (no network)
npm run dry-run             # fetches real data but does NOT write to the DB
npm start                  # real run: writes to the DB
```

`.env` needs:

| Variable | Where to get it |
|---|---|
| `SUPABASE_URL` | Already filled in `.env.example` (`https://mlszrccnrqunowjihfjg.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase dashboard → Project Settings → API → **service_role** key. Keep secret. |
| `SCRAPER_API_KEY` | Free key from https://www.scraperapi.com (free tier ~1,000 req/mo). Optional but needed for Amazon. |

> The **service_role** key bypasses row-level security so the worker can write.
> Never commit it or expose it in the browser — only in `.env` (gitignored) and GitHub secrets.

---

## 2. Make it run automatically (GitHub Actions — free)

The workflow is already at `.github/workflows/price-refresh.yml`. You just add 3 secrets:

1. Go to your repo on GitHub → **Settings → Secrets and variables → Actions → New repository secret**.
2. Add:
   - `SUPABASE_URL` → `https://mlszrccnrqunowjihfjg.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY` → your service_role key
   - `SCRAPER_API_KEY` → your free ScraperAPI key (optional)
3. Push the repo. Then **Actions → Price & Rating Refresh → Run workflow** to test it once
   (tick "dry run" the first time to be safe).

After that it runs **daily at 02:00 UTC** on its own. Change the schedule in the
workflow's `cron:` line (use https://crontab.guru).

> Tip: making the GitHub repo **public** gives unlimited free Actions minutes.
> Private repos get 2,000 free minutes/month — still plenty for this.

---

## 3. Docker (for learning + always-on hosting later)

You don't need Docker to run this (Actions handles it free), but it's a great way
to learn and to host it elsewhere.

```bash
cd workers/price-refresh
docker build -t jk-price-refresh .          # build the image
docker run --rm --env-file .env jk-price-refresh           # real run
docker run --rm --env-file .env jk-price-refresh npm run dry-run   # dry run
```

To run it on a schedule on a free always-on box: install Docker on an
**Oracle Cloud Always Free** VM and add a cron entry, or deploy as a
**Google Cloud Run job**.

---

## Tuning (env vars)

| Var | Default | Meaning |
|---|---|---|
| `AMAZON_MIN_AGE_HOURS` | 60 | How old an Amazon entry must be before re-checking |
| `OTHER_MIN_AGE_HOURS` | 20 | Same, for non-Amazon sites |
| `MAX_PER_RUN` | 20 | Max products processed per run |
| `MAX_SCRAPER_CALLS` | 25 | Max paid ScraperAPI calls per run (protects free quota) |
| `REQUEST_DELAY_MS` | 4000 | Pause between requests (be polite) |

---

## When a site changes and a price stops updating

Sites occasionally change their HTML. You'll see `✗ no price found` in the logs
for that platform. Fix is usually a one-line selector change in
`src/extract.ts` (the `fromSelectors` function), one block per site.

---

## Files

| File | Purpose |
|---|---|
| `src/index.ts` | Orchestrator: throttling, loop, DB writes |
| `src/platform.ts` | Detects platform + resolves short links |
| `src/fetchPage.ts` | Fetches HTML (direct or ScraperAPI) |
| `src/extract.ts` | Reads price/rating/etc. from HTML |
| `src/parse.ts` | Pure number-parsing helpers |
| `src/parse.test.ts` | Tests for the parsers |