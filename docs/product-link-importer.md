# Product link importer

Paste a product URL, get a draft listing. Lives at **`/admin/import`**.

## How it works

```
URL  →  fetchHtml (browser headers, 15s timeout, follows short links)
     →  adapter picked by hostname (lib/scrapers/index.ts)
     →  ScrapedProduct  (title, price, MRP, rating, images, sku, …)
     →  affiliate tag applied
     →  insert into products as status='draft', is_active=false
```

Nothing reaches the storefront until you approve it in `/admin/pending`.

## Where data comes from, per site

| Site | Primary source | Reliability |
|---|---|---|
| Nykaa, Flipkart, Myntra, Ajio | server-rendered schema.org `Product` JSON-LD | High |
| Meesho | `__NEXT_DATA__` blob, breadth-first searched | High |
| Amazon | DOM anchors (`#productTitle`, `.a-offscreen`, `hiRes` image JSON) | **Blocked from datacenter IPs** — see below |
| Anything else | JSON-LD → OpenGraph → `<title>` | Works on most Shopify/WooCommerce stores |

### The Amazon caveat

Amazon blocks automated requests from cloud IP ranges. Expect this to work from
`npm run dev` on your laptop and to fail intermittently once deployed to Vercel,
returning a 503 with a hint in the response. Options, in order of cost:

1. Import Amazon products from local dev, deploy the data (works today, free).
2. Set up a residential proxy and route `fetchHtml` through it.
3. Once your Associates account has 3 qualifying sales, switch the Amazon
   adapter to the official Product Advertising API 5.0 — no scraping, no blocks.

Meesho / Nykaa / Flipkart do not have this problem.

## API

```bash
# preview only — scrapes, writes nothing
curl 'localhost:3000/api/admin/import-product?url=https://www.meesho.com/x/p/abc'

# import one
curl -X POST localhost:3000/api/admin/import-product \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://www.nykaa.com/x/p/502211"}'

# import a batch, all filed under one category
curl -X POST localhost:3000/api/admin/import-product \
  -H 'Content-Type: application/json' \
  -d '{"urls":["...","..."],"section":"Women","category":"Kurtis"}'
```

Requires a signed-in admin session (RLS would reject the insert anyway).

Response fields per URL: `status` (`imported` | `duplicate` | `failed`),
`productId`, `scraped`, `missingFields`, `warnings`, `error`, `hint`.

`publish: true` is honoured **only** when `missingFields` is empty.

## Dedupe

On `sku` (`amazon-B08TVGZ4YT`, `meesho-4xk9z2`, …) first, then on the exact
affiliate link. Re-pasting the same product returns `status: "duplicate"` with
the existing product id instead of creating a second row.

## Affiliate links

Configured entirely through env vars — see `.env.local.example`. Amazon and
Flipkart take a query param; everything else goes through a network deeplink
template (`AFFILIATE_REDIRECT_TEMPLATE`) because those sites have no public
affiliate API.

## Running and checking it

Three levels, cheapest first. All from the VS Code terminal.

**1. Are the parsers sane?** Offline, ~2 seconds, no network or login.

```bash
npm run test:scrapers
```

30 assertions against fixture HTML shaped like each site's real markup.

**2. Does it work on a real link?** Hits the live site, prints everything it
found. No dev server, no admin login, writes nothing to the database.

```bash
npm run scrape -- "https://www.meesho.com/some-product/p/abc123"
npm run scrape -- "https://www.amazon.in/dp/B08TVGZ4YT" --json
```

Fields it could not find are marked `— MISSING`. Reads `.env.local`, so the
printed `affiliate url` is exactly what would get saved.

**3. The full flow.**

```bash
npm run dev
```

Sign in at `/login`, then open `/admin/import`. Paste a link → **Preview**
(scrapes only) → **Import as draft** (writes the row). Approve it in
`/admin/pending`.

### When an import comes back empty

Run `npm run test:scrapers` first. If the tests pass but a live link fails, the
site changed its markup — fix the adapter in `lib/scrapers/sites/`, then save
the page's HTML as a fixture so the test suite catches it next time.

## Adding a site

1. Write `lib/scrapers/sites/<site>.ts` exporting `parse<Site>(url, html)`.
   Start from `baseExtract(url, html, source)` and patch what it missed.
2. Add the hostname to `SITE_MATCHERS` in `lib/scrapers/index.ts`.
3. Add a case to `runAdapter`.
4. Add a fixture test.

Many sites need no adapter at all — try the generic path first.

## Related

`workers/price-refresh/` is a separate Cloudflare Worker for keeping prices
fresh (see `PRICE-AUTOMATION-AND-DOCKER-PLAN.md`). It currently has its own
half-built extraction using cheerio and does not compile. It could be pointed at
`lib/scrapers` instead of duplicating the logic.
