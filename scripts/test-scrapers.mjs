/**
 * Offline test for the scraper parsers.
 *
 * Runs each adapter against fixture HTML that mirrors the real markup shape of
 * each site, so a regression in the regexes fails here rather than in
 * production. No network access needed.
 *
 *   node scripts/test-scrapers.mjs
 *
 * It compiles lib/scrapers with the project's own TypeScript, so the only
 * prerequisite is `npm install`.
 */

import assert from 'node:assert/strict';
import { buildScrapers } from './build-scrapers.mjs';

console.log('compiling lib/scrapers…');
const { load, cleanup } = buildScrapers();

const { parseAmazon } = load('sites/amazon.js');
const { parseMeesho } = load('sites/meesho.js');
const { parseNykaa } = load('sites/nykaa.js');
const { parseMarketplace } = load('sites/flipkart.js');
const { baseExtract } = load('sites/shared.js');
const { parsePrice, parseRating, stripTracking, toShortTitle } = load('html.js');
const { detectSource } = load('index.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok   ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`  FAIL ${name}`);
    console.log(`       ${error.message}`);
  }
}

/* ------------------------------------------------------------------ *
 * helpers
 * ------------------------------------------------------------------ */

console.log('\nhelpers');

test('parsePrice handles Indian formatting', () => {
  assert.equal(parsePrice('₹1,299.00'), 1299);
  assert.equal(parsePrice('Rs. 1299'), 1299);
  assert.equal(parsePrice('₹12,34,567'), 1234567);
  assert.equal(parsePrice('1.299,50'), 1299.5);
  assert.equal(parsePrice(499), 499);
  assert.equal(parsePrice('₹999 (Inclusive of all taxes)'), 999);
});

test('parsePrice rejects junk instead of guessing', () => {
  assert.equal(parsePrice(''), null);
  assert.equal(parsePrice('Currently unavailable'), null);
  assert.equal(parsePrice(null), null);
  assert.equal(parsePrice(0), null);
});

test('parseRating normalises out-of-10 scores', () => {
  assert.equal(parseRating('4.3 out of 5 stars'), 4.3);
  assert.equal(parseRating('8.6'), 4.3);
  assert.equal(parseRating('nonsense'), null);
});

test('stripTracking removes referral noise but keeps identity params', () => {
  const cleaned = stripTracking(
    'https://www.flipkart.com/item/p/itm123?pid=ABC123&lid=LSTX&marketplace=FLIPKART&utm_source=x'
  );
  assert.ok(cleaned.includes('pid=ABC123'), 'pid must survive');
  assert.ok(!cleaned.includes('utm_source'), 'utm must go');
  assert.ok(!cleaned.includes('lid='), 'lid must go');
});

test('toShortTitle trims to a card-sized headline', () => {
  assert.equal(
    toShortTitle('Boat Rockerz 450 Bluetooth On Ear Headphones With Mic, Upto 15 Hours'),
    'Boat Rockerz 450 Bluetooth On Ear'
  );
});

test('detectSource routes hostnames and short links', () => {
  assert.equal(detectSource('https://www.amazon.in/dp/B01'), 'amazon');
  assert.equal(detectSource('https://amzn.to/3xYz'), 'amazon');
  assert.equal(detectSource('https://www.meesho.com/x/p/1'), 'meesho');
  assert.equal(detectSource('https://www.nykaafashion.com/x/p/1'), 'nykaa');
  assert.equal(detectSource('https://dl.flipkart.com/s/abc'), 'flipkart');
  assert.equal(detectSource('https://someshop.com/p/1'), 'generic');
});

/* ------------------------------------------------------------------ *
 * amazon
 * ------------------------------------------------------------------ */

console.log('\namazon');

const amazonHtml = `<!doctype html><html><head>
<title>boAt Rockerz 450 : Amazon.in</title>
<link rel="canonical" href="https://www.amazon.in/dp/B08TVGZ4YT/ref=cm_sw_r" />
<meta property="og:image" content="https://m.media-amazon.com/images/I/61abc._SX300_SY300_.jpg" />
</head><body>
<div id="wayfinding-breadcrumbs_feature_div"><ul><li><a href="#">Electronics</a></li><li><a href="#">Headphones</a></li></ul></div>
<span id="productTitle">  boAt Rockerz 450 Bluetooth On Ear Headphones with Mic  </span>
<a id="bylineInfo" href="#">Visit the boAt Store</a>
<div id="corePriceDisplay_desktop_feature_div">
  <span class="a-price aok-align-center"><span class="a-offscreen">&#8377;1,499.00</span><span aria-hidden="true"><span class="a-price-symbol">&#8377;</span><span class="a-price-whole">1,499<span class="a-price-decimal">.</span></span><span class="a-price-fraction">00</span></span></span>
</div>
<span class="a-price a-text-price"><span class="a-offscreen">&#8377;2,990.00</span></span>
<span class="a-icon-alt">4.2 out of 5 stars</span>
<span id="acrCustomerReviewText" class="a-size-base">1,04,552 ratings</span>
<div id="availability"><span class="a-color-success">In stock</span></div>
<div id="feature-bullets"><ul>
  <li><span class="a-list-item">Playback: Up to 15 hours of playtime</span></li>
  <li><span class="a-list-item">Bluetooth v5.0 with 10m range</span></li>
  <li><span class="a-list-item">See more product details</span></li>
</ul></div>
<script>var data = {"colorImages":{"initial":[{"hiRes":"https://m.media-amazon.com/images/I/61abc._SL1500_.jpg","large":"https://m.media-amazon.com/images/I/61abc._SX300_.jpg"},{"hiRes":"https://m.media-amazon.com/images/I/71def._SL1500_.jpg"}]}};</script>
</body></html>`;

const amazon = parseAmazon('https://www.amazon.in/dp/B08TVGZ4YT?ref=nav&utm_source=x', amazonHtml);

test('reads title from #productTitle, not the <title> tag', () => {
  assert.equal(amazon.title, 'boAt Rockerz 450 Bluetooth On Ear Headphones with Mic');
});

test('reads selling price and MRP separately', () => {
  assert.equal(amazon.price, 1499);
  assert.equal(amazon.priceAnchor, 2990);
});

test('extracts ASIN and rebuilds a clean canonical URL', () => {
  assert.equal(amazon.sku, 'B08TVGZ4YT');
  assert.equal(amazon.canonicalUrl, 'https://www.amazon.in/dp/B08TVGZ4YT');
});

test('reads rating and review count', () => {
  assert.equal(amazon.rating, 4.2);
  assert.equal(amazon.reviewsCount, '1,04,552');
});

test('prefers hiRes gallery images and strips size suffixes', () => {
  assert.ok(amazon.images.length >= 2, `expected 2+ images, got ${amazon.images.length}`);
  assert.ok(
    amazon.images[0].endsWith('/61abc.jpg'),
    `size suffix not stripped: ${amazon.images[0]}`
  );
});

test('builds description from feature bullets, dropping boilerplate', () => {
  assert.ok(amazon.description.includes('15 hours'));
  assert.ok(!amazon.description.includes('See more product details'));
});

test('reads brand, stock and breadcrumb category', () => {
  assert.equal(amazon.brand, 'boAt');
  assert.equal(amazon.inStock, true);
  assert.equal(amazon.category, 'Headphones');
});

test('reports no missing-field warnings on a complete page', () => {
  assert.deepEqual(amazon.warnings, []);
});

test('flags what it could not find on a stripped page', () => {
  const bare = parseAmazon(
    'https://www.amazon.in/dp/B000000000',
    '<html><head><title>x</title></head><body></body></html>'
  );
  assert.ok(bare.warnings.some((w) => w.includes('price')), 'should warn about price');
  assert.ok(bare.warnings.some((w) => w.includes('images')), 'should warn about images');
});

/* ------------------------------------------------------------------ *
 * meesho
 * ------------------------------------------------------------------ */

console.log('\nmeesho');

const meeshoState = {
  props: {
    pageProps: {
      initialState: {
        catalog: {
          product: {
            id: 88123,
            name: 'Trendy Rayon Printed Anarkali Kurti',
            min_product_price: 399,
            original_price: 1299,
            average_rating: 3.9,
            rating_count: 2140,
            brand_name: 'Meesho Fashion',
            category_name: 'Kurtis',
            description: 'Fabric: Rayon. Sleeve Length: Three-Quarter Sleeves.',
            in_stock: true,
            images: [
              'https://images.meesho.com/images/products/88123/a_512.jpg',
              { url: 'https://images.meesho.com/images/products/88123/b_512.jpg' },
            ],
          },
        },
      },
    },
  },
};

const meeshoHtml = `<!doctype html><html><head>
<title>Trendy Kurti | Meesho</title>
<link rel="canonical" href="https://www.meesho.com/trendy-kurti/p/4xk9z2" />
<meta property="og:title" content="Trendy Rayon Printed Anarkali Kurti" />
<meta property="og:image" content="https://images.meesho.com/images/products/88123/a_512.jpg" />
</head><body>
<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(meeshoState)}</script>
</body></html>`;

const meesho = parseMeesho('https://www.meesho.com/trendy-kurti/p/4xk9z2', meeshoHtml);

test('digs the product out of __NEXT_DATA__ without a hardcoded path', () => {
  assert.equal(meesho.title, 'Trendy Rayon Printed Anarkali Kurti');
  assert.equal(meesho.price, 399);
  assert.equal(meesho.priceAnchor, 1299);
});

test('reads rating, count, brand and category', () => {
  assert.equal(meesho.rating, 3.9);
  assert.equal(meesho.reviewsCount, '2140');
  assert.equal(meesho.brand, 'Meesho Fashion');
  assert.equal(meesho.category, 'Kurtis');
});

test('handles mixed string/object image arrays', () => {
  assert.equal(meesho.images.length, 2);
  assert.ok(meesho.images.every((url) => url.startsWith('https://')));
});

test('extracts the Meesho product id for dedupe', () => {
  assert.equal(meesho.sku, '4xk9z2');
});

test('falls back to OpenGraph when __NEXT_DATA__ is absent', () => {
  const ogOnly = parseMeesho(
    'https://www.meesho.com/x/p/abc123',
    `<html><head><meta property="og:title" content="Fallback Kurti" />
     <meta property="og:image" content="https://images.meesho.com/x.jpg" />
     <meta property="og:description" content="A kurti" /></head><body></body></html>`
  );
  assert.equal(ogOnly.title, 'Fallback Kurti');
  assert.equal(ogOnly.images.length, 1);
  assert.ok(ogOnly.warnings.some((w) => w.includes('price')));
});

/* ------------------------------------------------------------------ *
 * nykaa
 * ------------------------------------------------------------------ */

console.log('\nnykaa');

const nykaaLd = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'BreadcrumbList', itemListElement: [] },
    {
      '@type': 'Product',
      name: 'Lakme Absolute Matte Lipstick',
      description: 'A high-pigment matte lipstick.',
      sku: '502211',
      brand: { '@type': 'Brand', name: 'Lakme' },
      category: 'Lips',
      image: [
        'https://images-static.nykaa.com/media/catalog/product/1/a.jpg?tr=w-500',
        { '@type': 'ImageObject', url: 'https://images-static.nykaa.com/media/catalog/product/1/b.jpg' },
      ],
      aggregateRating: { '@type': 'AggregateRating', ratingValue: '4.4', reviewCount: '3112' },
      offers: {
        '@type': 'Offer',
        price: '575',
        priceCurrency: 'INR',
        availability: 'https://schema.org/InStock',
      },
    },
  ],
};

const nykaaHtml = `<!doctype html><html><head>
<link rel="canonical" href="https://www.nykaa.com/lakme-absolute-matte-lipstick/p/502211" />
<script type="application/ld+json">${JSON.stringify(nykaaLd)}</script>
</head><body>
<script>window.__PRELOADED_STATE__ = {"pdp":{"product":{"name":"Lakme Absolute Matte Lipstick","mrp":650,"offerPrice":575,"inStock":true,"images":[{"imageUrl":"https://images-static.nykaa.com/media/catalog/product/1/c.jpg"}]}}};</script>
</body></html>`;

const nykaa = parseNykaa('https://www.nykaa.com/lakme-absolute-matte-lipstick/p/502211', nykaaHtml);

test('reads a Product node nested inside @graph', () => {
  assert.equal(nykaa.title, 'Lakme Absolute Matte Lipstick');
  assert.equal(nykaa.price, 575);
  assert.equal(nykaa.brand, 'Lakme');
  assert.equal(nykaa.category, 'Lips');
});

test('pulls MRP from __PRELOADED_STATE__ that JSON-LD omits', () => {
  assert.equal(nykaa.priceAnchor, 650);
});

test('normalises JSON-LD image strings and ImageObjects, dropping ?tr= resize', () => {
  assert.ok(nykaa.images.length >= 2, `got ${nykaa.images.length}`);
  assert.ok(!nykaa.images.some((url) => url.includes('?tr=')), 'resize params must be stripped');
});

test('reads availability, rating and review count', () => {
  assert.equal(nykaa.inStock, true);
  assert.equal(nykaa.rating, 4.4);
  assert.equal(nykaa.reviewsCount, '3112');
});

/* ------------------------------------------------------------------ *
 * flipkart
 * ------------------------------------------------------------------ */

console.log('\nflipkart');

const flipkartHtml = `<!doctype html><html><head>
<link rel="canonical" href="https://www.flipkart.com/noise-colorfit/p/itm9f8e7d6c?pid=SMWGH7YZ5FZYQK9G&lid=LSTX&otracker=search" />
<script type="application/ld+json">${JSON.stringify({
  '@type': 'Product',
  name: 'Noise ColorFit Pro 4 Smartwatch',
  description: '1.72 inch display with Bluetooth calling.',
  image: 'https://rukminim2.flixcart.com/image/128/128/xif0q/smartwatch/a.jpeg',
  aggregateRating: { ratingValue: '4.1', reviewCount: '18422' },
  offers: { price: '2499', priceCurrency: 'INR', availability: 'InStock' },
})}</script>
</head><body>
<div class="_30jeq3 _16Jk6d">₹2,499</div><div class="_3I9_wc">₹4,999</div>
<span>18,422 Ratings</span>
</body></html>`;

const flipkart = parseMarketplace(
  'https://www.flipkart.com/noise-colorfit/p/itm9f8e7d6c?pid=SMWGH7YZ5FZYQK9G&otracker=search',
  flipkartHtml,
  'flipkart'
);

test('reads the JSON-LD product', () => {
  assert.equal(flipkart.title, 'Noise ColorFit Pro 4 Smartwatch');
  assert.equal(flipkart.price, 2499);
  assert.equal(flipkart.rating, 4.1);
});

test('extracts the pid for dedupe', () => {
  assert.equal(flipkart.sku, 'SMWGH7YZ5FZYQK9G');
});

test('upgrades the Flipkart CDN thumbnail to full size', () => {
  assert.ok(flipkart.images[0].includes('/image/832/832/'), flipkart.images[0]);
});

test('strips otracker but keeps pid in the canonical URL', () => {
  assert.ok(flipkart.canonicalUrl.includes('pid='));
  assert.ok(!flipkart.canonicalUrl.includes('otracker'));
});

/* ------------------------------------------------------------------ *
 * generic
 * ------------------------------------------------------------------ */

console.log('\ngeneric');

test('reads a plain Shopify-style product page', () => {
  const html = `<html><head>
    <meta property="og:title" content="Handmade Ceramic Mug" />
    <meta property="og:description" content="Stoneware, 300ml." />
    <meta property="og:image" content="https://cdn.shopify.com/s/files/mug.jpg" />
    <meta property="product:price:amount" content="749.00" />
    <meta property="product:price:currency" content="INR" />
  </head><body></body></html>`;

  const product = baseExtract('https://someshop.myshopify.com/products/mug', html, 'generic');
  assert.equal(product.title, 'Handmade Ceramic Mug');
  assert.equal(product.price, 749);
  assert.equal(product.currency, 'INR');
  assert.equal(product.images.length, 1);
});

test('survives malformed JSON-LD without throwing', () => {
  const html = `<html><head><title>Broken</title>
    <script type="application/ld+json">{ "@type": "Product", "name": "Oops", }</script>
    </head><body></body></html>`;
  const product = baseExtract('https://example.com/p/1', html, 'generic');
  assert.equal(product.title, 'Oops');
});

/* ------------------------------------------------------------------ */

cleanup();
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
