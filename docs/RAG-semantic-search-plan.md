# RAG Product Assistant — Integration Plan (for Final-Year Paper)

**Scope:** genuine Retrieval-Augmented Generation. Retrieval half is the free/no-cost stack from the earlier plan (§1); a thin generation layer is added on top so the system is accurately describable as RAG in the paper, with a retrieval-only ablation built in for free.

---

## 1. Retrieval half (unchanged, still free)

RAG has two halves: **R**etrieval (embeddings + vector search) and **G**eneration (the LLM). You only want the R. That half needs an *embedding model*, which is not an LLM — it's a ~30 MB encoder that turns text into a 384-number vector. No text generation, no tokens billed, no OpenAI/Anthropic account.

Three ways to get embeddings without any paid API:

| Option | Where it runs | Cost | Verdict |
|---|---|---|---|
| **A. Supabase built-in `gte-small`** | Supabase Edge Function, `Supabase.ai.Session('gte-small')` | ₹0 — no extra charge, ~<1s incl. cold start | **Recommended.** Zero new infra, zero keys, already in your stack |
| **B. Transformers.js locally** | Node script on your machine / CI, `Xenova/all-MiniLM-L6-v2` | ₹0 | Good fallback; same 384-dim output, but query-time embedding needs a Node runtime |
| **C. Postgres FTS + `pg_trgm`** | Postgres only | ₹0 | Not semantic — keyword/typo matching only. Still worth adding as the hybrid partner (see §5) |

Plan below uses **A for query-time, B for backfill** (backfill of a few hundred products is faster in a local loop than round-tripping an Edge Function), both producing 384-dim vectors so they're interchangeable.

**Honest limitation:** `gte-small` and MiniLM are English-trained. Hinglish or Tamil queries ("kammi price wala earphone") will retrieve poorly. If that's a real share of your traffic, the hybrid trigram layer in §5 carries more weight than the vector layer.

---

## 2. Generation layer (the "G" in RAG)

Retrieval alone (§1) returns ranked product rows — that's dense retrieval / semantic search, not RAG, no matter how good the embeddings are. To make the system genuinely RAG, the top-k retrieved products get passed as context into an LLM prompt, which then generates a natural-language answer grounded in those products (e.g. "For a budget wireless earbud under ₹1500 with good bass, the JBL Tune 130NC and boAt Rockerz 255 Pro+ both match — the JBL has better ANC, the boAt has longer battery life.").

**Model choice — free tier, low volume:**

| Option | Notes |
|---|---|
| **Gemini 2.5 Flash API (Recommended)** | Free tier: 10 requests/min, 250 requests/day, 250K tokens/min, per Google's published limits as of Dec 2025. A student evaluation set (50–200 test queries) fits comfortably inside the daily quota. No card required. |
| **Local model via Ollama** (Llama 3.2 3B / Phi-3-mini) | Zero rate limits, fully offline, reproducible for the paper (no dependency on an external API being up during your viva). Needs ~4-8GB RAM, no GPU required for these sizes. |
| **Anthropic/OpenAI paid API** | Pennies for a few hundred generations, but adds a billing dependency you don't need for a project this size. |

Recommendation: **Ollama locally for development and the bulk of evaluation** (unlimited, free, deterministic re-runs), **Gemini free tier as a secondary data point** to show the pipeline is provider-agnostic — good for a "generalizability" paragraph in the paper.

**Prompt shape (RAG grounding — the part reviewers will look for):**

```
System: You are a product assistant for an affiliate store. Only recommend
products from the CONTEXT below. If none fit, say so — do not invent products.

CONTEXT (top-5 retrieved products):
1. {name} — ₹{price} — {description}
2. ...

User question: {query}
```

Constraining generation to *only* the retrieved context (rather than the model's own knowledge) is what separates RAG from "chatbot with search results pasted in" — and it's also the part your examiners will ask about, so it's worth stating explicitly in the methodology section: the model is instructed not to answer from parametric knowledge, and retrieval failure (empty context) is handled as an explicit "no match" response rather than a hallucinated one.

---

## 3. Current state (what I found)

- Next.js 16 (App Router) + Supabase, 13 migrations applied
- `products` table: `name`, `short_title`, `description`, `category`, `category_id`, `price`, `discount_price`, `status`, `is_active`, `sku`
- Public reads go through the `list_public_products()` SECURITY DEFINER RPC, filtering `is_active` + `status = 'published'`
- **There is no search feature today** — `app/shop/page.tsx` just redirects to `/`. So this is net-new, not a replacement. Nothing to break.
- `pgvector` is not enabled yet

---

## 4. Database changes

New migration: `supabase/migrations/<timestamp>_add_product_embeddings.sql`

```sql
create extension if not exists vector;

alter table public.products
  add column if not exists embedding vector(384),
  add column if not exists embedding_input text,   -- exact text that was embedded
  add column if not exists embedded_at timestamptz;

-- HNSW beats IVFFlat here: no training step, no rebuild as the catalogue grows.
create index if not exists products_embedding_idx
  on public.products using hnsw (embedding vector_cosine_ops);
```

Search RPC — mirrors the visibility rules of `list_public_products()` so unpublished
products can never leak through search:

```sql
create or replace function public.search_products(
  query_embedding vector(384),
  match_threshold float default 0.30,
  match_count int default 20,
  filter_category text default null
)
returns table (id uuid, name text, short_title text, description text,
               price numeric, discount_price numeric, category text,
               thumbnail_url text, amazon_link text, similarity float)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.short_title, p.description, p.price, p.discount_price,
         p.category, p.thumbnail_url, p.amazon_link,
         1 - (p.embedding <=> query_embedding) as similarity
  from public.products p
  where p.embedding is not null
    and coalesce(p.is_active, true) = true
    and coalesce(p.status, 'published') = 'published'
    and (filter_category is null or p.category = filter_category)
    and 1 - (p.embedding <=> query_embedding) > match_threshold
  order by p.embedding <=> query_embedding
  limit match_count;
$$;

grant execute on function public.search_products to anon, authenticated;
```

`<=>` is cosine distance. Keep `order by` on raw distance — wrapping it in `1 - x` stops the HNSW index being used.

**Rollback:** drop the function, drop the index, drop the three columns. No existing column or policy is touched.

---

## 5. Files to add

```
supabase/migrations/<ts>_add_product_embeddings.sql   new   SQL above
supabase/functions/embed-query/index.ts               new   gte-small, text -> 384 floats
lib/embeddings.ts                                     new   buildEmbeddingInput(product) — single source of truth
scripts/backfill-embeddings.mjs                       new   Transformers.js, batch-embeds unembedded rows
app/api/search/route.ts                               new   POST { q } -> embed -> RPC -> retrieval-only results
app/api/ask/route.ts                                  new   POST { q } -> retrieve -> build prompt -> LLM -> grounded answer + sources
lib/rag/prompt.ts                                     new   buildGroundedPrompt(query, products) — the template in §2
lib/rag/generate.ts                                   new   thin wrapper: same interface for Ollama and Gemini backends
components/SearchBar.tsx                              new   debounced input + result list (retrieval-only view)
components/AskAssistant.tsx                           new   chat-style box for the RAG answer view
app/api/admin/import-product/route.ts                 edit  fire-and-forget embed on create
app/api/creator/import-product/route.ts               edit  same
package.json                                          edit  + @xenova/transformers (dev), + "embed" script
scripts/eval-rag.mjs                                  new   runs the test query set through both /api/search and /api/ask, logs metrics for §7
```

**`lib/embeddings.ts` matters more than it looks.** The backfill script and the import routes must build the embedded string identically, or new products land in a different region of vector space than backfilled ones and rank inconsistently. One exported function, both callers use it:

```ts
export function buildEmbeddingInput(p) {
  return [p.short_title || p.name, p.category, p.description]
    .filter(Boolean).join('. ').slice(0, 1000);
}
```

**Result caching:** in `app/api/search/route.ts`, wrap the RPC in `unstable_cache` keyed on the normalised query. Popular queries then skip both the embedding call and the DB round-trip.

---

## 6. Hybrid: why vector alone will disappoint you

Pure vector search is bad at exactly what shoppers type most — brand names, model numbers, SKUs. A query for "boAt Rockerz 450" embeds to something generic and may rank a random pair of headphones above the exact product. Meanwhile trigram search nails it.

So: run both, merge with Reciprocal Rank Fusion.

```sql
create extension if not exists pg_trgm;
create index if not exists products_name_trgm_idx
  on public.products using gin (name gin_trgm_ops);
```

Then a `hybrid_search_products` RPC that unions the vector top-N and the trigram top-N, scoring each row `sum(1.0 / (60 + rank))` across the two lists. RRF needs no score normalisation between the two very different scales, which is why it's the standard choice.

This is where most of the real quality comes from. Build §4–5 first, confirm it works, then add this.

---

## 7. Cost & performance

| Item | Cost |
|---|---|
| Embedding API | ₹0 — `gte-small` runs inside Edge Functions at no extra charge |
| Backfill | ₹0 — runs locally on your machine |
| Storage | 384 dims × 4 bytes ≈ 1.5 KB/product. 1,000 products ≈ 1.5 MB |
| Query latency | ~200–400 ms end to end (embed ~100–300 ms + HNSW lookup <10 ms) |
| Ongoing | ₹0. Only your existing Supabase plan |

Compare: OpenAI `text-embedding-3-small` would be roughly ₹0.002 per 1,000 queries — not expensive, but it's an extra key, an extra vendor, an extra thing to rotate. Not worth it at this scale.

**Generation cost:** ₹0 with Ollama (local compute only). Gemini free tier: ₹0 up to 250 requests/day — comfortably covers a 100-200 query evaluation set run once or twice.

---

## 8. Build order

1. Migration — `vector` extension, columns, HNSW index, `search_products` RPC
2. `lib/embeddings.ts` — the shared input builder
3. `scripts/backfill-embeddings.mjs` — embed the existing catalogue, verify vectors landed
4. Sanity check in SQL: embed "wireless earbuds for running" by hand, call the RPC, eyeball whether the top 10 are sane **before** writing any UI
5. `supabase/functions/embed-query` — deploy, curl it
6. `app/api/search/route.ts` — wire embed → RPC, add caching (this is your retrieval-only baseline/ablation)
7. Install Ollama, pull a small model, confirm it runs locally
8. `lib/rag/prompt.ts` + `lib/rag/generate.ts` — grounded prompt template, provider-agnostic call
9. `app/api/ask/route.ts` — retrieve → prompt → generate → return answer + which products it cited
10. `components/SearchBar.tsx` and `components/AskAssistant.tsx` — wire into the UI
11. Hook both import routes so new products self-embed
12. Add the hybrid RRF layer (§6)
13. `scripts/eval-rag.mjs` — run the test query set, compute the metrics in §9, write up results

Step 4 is the go/no-go gate for retrieval quality. If relevance is poor with your actual product descriptions, that's a data problem — thin or scraped-boilerplate descriptions embed badly — and no amount of prompt engineering fixes it downstream. Better to find out at step 4 than step 9.

---

## 9. Evaluation methodology (for the paper)

This is the part that turns "I built a thing" into a research contribution — a paper needs a comparison, not just a demo.

**Build a labelled test set:** 50-150 realistic shopper queries ("gift for my mom under ₹2000", "boAt Rockerz 450", "waterproof bluetooth speaker"), each with a manually judged set of relevant product IDs from your catalogue. This is the single most time-consuming part of the whole project — budget real time for it, it can't be automated away.

**Report two layers of metrics, because retrieval and generation fail independently:**

Retrieval quality (does the right product even get found):
- Precision@k, Recall@k, NDCG@k for k = 5 and 10
- Compare three retrieval modes: keyword-only (trigram, §6) vs vector-only (§4) vs hybrid RRF (§6) — this three-way table is your core ablation and the easiest "novel comparison" to defend in a viva

Generation quality (given correct retrieval, is the answer any good):
- Groundedness: does the answer only mention retrieved products, or does it hallucinate a product not in context? (manually check on a sample, or use a second LLM call as judge — mention the limitation either way)
- Answer relevance: does it address the actual question
- A small human evaluation (you + 2-3 others rating 20-30 answers on a 1-5 scale) is standard practice and reviewers expect to see it

**The retrieval-only ablation is free and already built** — §6's `/api/search` output *is* your "RAG without generation" baseline row in the results table. That single design choice (building retrieval as its own addressable endpoint, not buried inside the generation call) is what makes the paper's comparison possible without extra engineering.

---

## 10. Open questions

1. **How many products are live, and how good are the descriptions?** Semantic search on 40 products with one-line scraped titles won't beat a plain dropdown. It earns its keep somewhere north of a few hundred products with real prose.
2. **Per-creator scoping** — `app/store/[creatorId]` exists. Should search be global or scoped per creator storefront? Changes the RPC signature.
3. **Should search results log to `analytics`?** A `search` event type would tell you what shoppers want that you don't stock — arguably more valuable than the search feature itself.
4. **Re-embedding on edit** — if an admin edits a description, the vector goes stale. Simplest fix: a `products` UPDATE trigger that nulls `embedded_at`, plus a nightly cron that re-embeds anything stale.
5. **Paper framing** — is the contribution "RAG applied to affiliate e-commerce" (domain application paper) or "hybrid retrieval + grounded generation architecture" (more systems-y)? Worth deciding before writing §9's evaluation, since it determines which ablation your committee will care about most.
