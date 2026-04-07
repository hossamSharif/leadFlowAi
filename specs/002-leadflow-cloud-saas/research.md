# Research: LeadFlow AI Cloud SaaS Platform

**Branch**: `002-leadflow-cloud-saas` | **Date**: 2026-04-05

---

## 1. Authentication & Database — Supabase Auth + RLS

### Decision: Supabase (Auth + PostgreSQL + RLS)
### Rationale
Supabase provides auth, database, and row-level security in one managed service. The `@supabase/ssr` package integrates natively with Next.js 14 App Router via `createBrowserClient` and `createServerClient`. Middleware-based token refresh is the canonical pattern.

### Key Findings

- **Package**: `@supabase/ssr` (NOT the deprecated `@supabase/auth-helpers-nextjs`) + `@supabase/supabase-js`
- **Three client patterns**: Browser (auto cookies), Server Components (read-only cookies via `getAll`), Middleware (read/write via `getAll` + `setAll`)
- **Critical rule**: Always use `supabase.auth.getUser()` on the server (validates token with Supabase). Never trust `getSession()` alone — it reads unverified cookie data.
- **Middleware is mandatory** for token refresh — Server Components have read-only cookie access and cannot write refreshed tokens.

### RLS Pattern (Multi-Tenant)
Every table gets `user_id uuid references auth.users not null` with policies using `(select auth.uid()) = user_id`. The subselect wrapper lets Postgres cache `auth.uid()` per-statement instead of per-row.

### Auto-Create Profile Trigger
```sql
create function public.handle_new_user() returns trigger
set search_path = ''
as $$ begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  return new;
end; $$ language plpgsql security definer;
```
- `security definer` required (trigger runs on `auth.users`)
- `set search_path = ''` prevents search_path injection

### Common Pitfalls
1. Forgetting to enable RLS — tables are wide open without it
2. Missing `WITH CHECK` on INSERT/UPDATE — allows inserting rows with another user's `user_id`
3. Not indexing columns used in RLS policies — causes full table scans
4. Service role key bypasses RLS — never expose to client

### Alternatives Considered
- **NextAuth.js + Prisma**: More flexible auth but requires separate DB setup, no built-in RLS
- **Clerk**: Excellent DX but adds another vendor, no integrated DB
- **Supabase chosen** because it provides auth + DB + RLS in one service, reducing operational complexity

---

## 2. Lead Scraping — Apify API

### Decision: `compass/crawler-google-places` actor via `apify-client` SDK
### Rationale
Most popular Google Maps scraping actor (309K+ users, 4.7/5 rating). Maintained by Compass team. ~$2.10 per 1,000 places.

### Key Findings

**SDK Pattern**: `apify-client` npm package
- **Async start + webhook** is the recommended pattern for SaaS: `client.actor('compass/crawler-google-places').start(input)` → webhook fires at `/api/webhook/apify` on completion
- Alternative: `actor.call(input)` blocks until done (acceptable for small jobs)

**Output Field Mapping**:

| Lead Field | Actor Field | Notes |
|---|---|---|
| name | `title` | Business name |
| address | `address` | Full formatted address |
| phone | `phone` | Also `phoneUnformatted` available |
| email | — | **Not scraped from Google Maps**. Use companion actor `compass/enrich-google-maps-dataset-with-contacts` |
| website | `website` | URL |
| rating | `totalScore` | Numeric (e.g., 4.6) |
| reviewCount | `reviewsCount` | Integer |
| category | `categoryName` | Primary; `categories` array also available |
| latitude | `location.lat` | Nested |
| longitude | `location.lng` | Nested |
| googleMapsUrl | `url` | Full Maps URL |
| placeId | `placeId` | Google Place ID |

**Email gap**: Google Maps doesn't display emails. The `compass/enrich-google-maps-dataset-with-contacts` companion actor visits business websites to extract emails/social links. This can run as a second pass.

**Rate Limits**: 250K requests/min global. 60 req/sec per resource. Auto-retry with exponential backoff built into client.

**Multi-Tenant Considerations**:
- All tenants run under one Apify account — track `actorRunId` → `userId`/`jobId`
- Scale plan ($199/mo) gives 128 concurrent runs
- Implement per-tenant quota tracking to prevent one tenant exhausting budget

### Alternatives Considered
- **Playwright (current)**: Cannot run on Vercel (binary size + timeout). Fragile selectors. Not suitable for SaaS.
- **SerpAPI**: Simpler but less data per result, more expensive at scale
- **Apify chosen** because of rich output, proven reliability at scale, and competitive pricing

---

## 3. Background Jobs — Architecture Decision

### Decision: Hybrid approach — Inngest for Vercel-compatible jobs + separate Railway worker for Baileys
### Rationale
Bull/BullMQ cannot run workers inside Vercel serverless functions. Inngest provides durable step functions that work within Vercel's timeout limits. The Baileys WhatsApp worker inherently needs a long-running process anyway.

### Key Findings

**Bull/BullMQ + Upstash Redis Issues**:
- Bull requires persistent Redis connections with blocking commands (`BRPOPLPUSH`)
- Upstash HTTP-based Redis is incompatible with Bull's `ioredis` requirement
- Even with Upstash TCP endpoint, Vercel tears down connections after each invocation
- **Workers cannot live inside Vercel serverless functions**

**Recommended Architecture**:

| Job Type | Platform | Technology |
|---|---|---|
| Scraping (Apify orchestration) | Vercel | Inngest step functions |
| AI cleaning/crafting batches | Vercel | Inngest step functions |
| Email campaign sending | Vercel | Inngest step functions |
| WhatsApp session + messaging | Railway | Standalone Node.js with BullMQ |

**Why Inngest**:
- First-class Vercel integration
- Step functions: each `step.run()` gets its own timeout window
- Built-in concurrency control, rate limiting, retries
- Free tier: 5K runs/month
- A scraping job can be split: step 1 = start Apify run, step 2 = poll/wait, step 3 = process results

**Vercel Timeout Context**:
- Hobby: 10s, Pro: 60s (configurable to 300s), Enterprise: 900s
- With Inngest, each step runs independently within these limits
- Pro plan minimum recommended

### Alternatives Considered
- **Trigger.dev v3**: Good but runs on their infra (vendor lock-in for compute)
- **QStash**: Too simple for complex job orchestration
- **Self-hosted BullMQ workers on Railway**: Works but adds operational complexity for jobs that could run on Vercel via Inngest
- **Hybrid chosen** to minimize infrastructure while keeping Baileys as a dedicated service

---

## 4. AI Pipeline — Anthropic Claude

### Decision: Claude Sonnet 4.6 for most tasks, Opus 4.6 for research
### Rationale
Sonnet is fast and cheap ($3/$15 per MTok), only 1.2% behind Opus on benchmarks. Structured JSON outputs are now GA — zero parsing errors via constrained decoding.

### Key Findings

**Structured Outputs (GA — no beta header)**:
```typescript
output_config: {
  format: {
    type: "json_schema",
    schema: { /* JSON Schema */ }
  }
}
```
- Guarantees valid JSON matching the schema through constrained decoding
- Zero `JSON.parse()` errors — eliminates the biggest risk in AI data cleaning
- Zod integration available for TypeScript schema definitions

**Batch API**: Up to 10K requests per batch, 50% cost discount, completes within 24h (typically <1h). Good for bulk cleaning/crafting jobs that aren't time-sensitive.

**Token Counting**: `client.messages.countTokens()` endpoint for pre-flight checks. Every response includes `usage: { input_tokens, output_tokens }` for billing.

**Model Selection**:

| Task | Model | Why |
|---|---|---|
| Lead cleaning | Sonnet 4.6 | Structured extraction, fast, cheap |
| Message crafting (WA) | Sonnet 4.6 | Short copy, no deep reasoning needed |
| Message crafting (email) | Sonnet 4.6 | Standard generation task |
| Lead research | Opus 4.6 | Complex multi-source analysis |

**Pricing**:

| Model | Standard (input/output per MTok) | Batch (50% off) |
|---|---|---|
| Sonnet 4.6 | $3 / $15 | $1.50 / $7.50 |
| Opus 4.6 | $5 / $25 | $2.50 / $12.50 |

**Rate Limits**: Tier 1 starts at 50 RPM for Sonnet. Exponential backoff with jitter for 429 errors. Check `anthropic-ratelimit-*` headers proactively.

### Alternatives Considered
- **OpenAI GPT-4o**: Comparable quality but no structured JSON guarantee at schema level
- **Claude chosen** per spec requirements; structured outputs eliminate JSON parsing issues

---

## 5. Website Crawling — Firecrawl

### Decision: Firecrawl API for lead website research
### Rationale
Firecrawl's `/extract` endpoint provides AI-powered structured data extraction with schema validation — ideal for pulling business info (hours, services, contact info) from lead websites.

### Key Findings
- `/scrape` endpoint: URL → clean markdown. Handles JS rendering, anti-bot.
- `/extract` endpoint: URL → structured JSON via AI + schema. Ideal for lead enrichment.
- **Pricing**: Standard plan $83/mo, 200 req/min. Free tier: 500 one-time credits.
- 1 credit = 1 page basic scrape. Extract with enhanced mode: 7-10 credits/page.

### Alternatives Considered
- **Jina Reader API**: Simpler/cheaper (free tier generous), but lacks structured extraction
- **Firecrawl chosen** for the `/extract` endpoint which directly outputs structured business data

---

## 6. Email Sending — Resend

### Decision: Resend API for transactional and campaign emails
### Rationale
Modern developer-focused email API with built-in tracking (opens, clicks, bounces) via webhooks. Simple SDK. Reasonable pricing.

### Key Findings
- **SDK**: `resend` npm package. `resend.emails.send({ from, to, subject, html })`
- **Pricing**: Free (3K/mo, 100/day), Pro $20 (50K/mo), Scale $90 (100K/mo)
- **Rate limit**: 5 req/sec all plans. Bulk sending 50 emails ≈ 10 seconds.
- **Webhook events**: `email.sent`, `email.delivered`, `email.opened`, `email.clicked`, `email.bounced`, `email.complained`
- **Open tracking**: Built-in tracking pixel, fires `email.opened` webhook
- **Retry schedule**: 5s, 5min, 30min, 2h, 5h, 10h. Use `svix-id` header for dedup.

### Alternatives Considered
- **SendGrid**: More mature but more complex setup, overkill for initial launch
- **Postmark**: Excellent deliverability but more expensive
- **Resend chosen** for simplicity, built-in tracking, and React Email compatibility

---

## 7. Payments — Stripe

### Decision: Stripe Checkout + Billing + Customer Portal
### Rationale
Industry standard for SaaS billing. Hosted Checkout handles PCI compliance. Customer Portal handles subscription management.

### Key Findings

**Checkout Flow**: API route creates `Checkout Session` with `mode: 'subscription'` → redirect to Stripe-hosted page → webhook confirms payment. Never trust redirect alone.

**Critical Webhook Events**:
- `checkout.session.completed` — Initial subscription. Link Stripe customer to user.
- `invoice.payment_succeeded` — Recurring payment. Reset usage counters.
- `customer.subscription.updated` — Plan change.
- `customer.subscription.deleted` — Cancellation. Downgrade to free.

**Idempotency**: Store processed `event.id` in database. Check before processing. Use upserts.

**Raw Body Required**: Stripe signature verification needs raw request body. In App Router: `const body = await request.text()`.

**Customer Portal**: Handles payment method updates, invoice viewing, plan changes, cancellation. Create via `stripe.billingPortal.sessions.create()`.

**Database additions**: `stripe_customer_id`, `stripe_subscription_id`, `subscription_status`, `current_period_end` on profiles table.

### Alternatives Considered
- **Paddle**: Simpler but less control, acts as merchant of record
- **LemonSqueezy**: Easier setup but smaller ecosystem
- **Stripe chosen** per spec requirements; most flexible, best documentation

---

## 8. Deployment Architecture

### Decision: Vercel (Next.js) + Railway (Baileys worker)
### Rationale
Vercel for frontend + API routes + Inngest background jobs. Railway for the always-on WhatsApp Baileys worker that needs persistent WebSocket connections.

### Key Findings
- **Vercel Pro plan minimum** for 60s function timeout (configurable to 300s)
- **Playwright cannot run on Vercel** (binary size + timeout) — replaced by Apify API calls
- **Baileys needs persistent process** — Railway Dockerfile deployment with long-running Node.js
- **Inngest handles** all other background jobs within Vercel's timeout via step functions

### Architecture Diagram
```
┌─────────────────────────────┐     ┌──────────────────┐
│  Vercel (Next.js)           │     │  Railway          │
│  ├─ App Router (pages)      │     │  └─ Baileys Worker│
│  ├─ API Routes              │◄───►│     (Node.js)     │
│  └─ Inngest Functions       │     └──────────────────┘
│     ├─ Scraping orchestration│            │
│     ├─ AI batch processing  │            │
│     └─ Email campaigns      │            ▼
└──────────┬──────────────────┘     ┌──────────────────┐
           │                        │  Upstash Redis    │
           ▼                        │  (pub/sub + queue)│
    ┌──────────────┐                └──────────────────┘
    │  Supabase    │
    │  ├─ Auth     │
    │  ├─ PostgreSQL│
    │  └─ RLS      │
    └──────────────┘
           │
    ┌──────┴───────────────────────────────┐
    │  External APIs                        │
    │  ├─ Apify (scraping)                 │
    │  ├─ Anthropic Claude (AI)            │
    │  ├─ Firecrawl (website crawl)        │
    │  ├─ Resend (email)                   │
    │  └─ Stripe (billing)                 │
    └──────────────────────────────────────┘
```
