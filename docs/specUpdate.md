

## Product Overview

LeadFlow AI is a full-stack SaaS application that enables users to scrape business leads from Google Maps, clean and enrich data using AI, craft personalized outreach messages with AI, and bulk send those messages via WhatsApp and cold email — all from one platform.

**Target market:** Global, English-speaking — freelancers, agencies, SaaS companies, small businesses doing cold outreach.

**Current state:** Local-only Next.js 14 app with Playwright-based Google Maps scraping, SQLite database, and WhatsApp sending via Baileys (QR scan + bulk send). Single user, no auth, no payments.

**Target state:** Multi-tenant cloud SaaS with third-party scraping API (no Playwright), PostgreSQL, user authentication, Stripe billing, AI pipeline (cleaning + research + message crafting), WhatsApp bulk send via Baileys, and cold email campaigns via Resend.

---

## Tech Stack (Final Decisions)

```
Frontend:         Next.js 14 (App Router) + React 18 + TypeScript
Styling:          Tailwind CSS + shadcn/ui components
Database:         PostgreSQL via Supabase (replaces SQLite)
Auth:             Supabase Auth (email/password + Google OAuth)
Scraping:         Outscraper API — 100% API, no Playwright (cheapest at ~$0.003/lead)
AI Engine:        Claude API via Anthropic SDK
                    - Haiku for fast/cheap operations (cleaning, short messages)
                    - Sonnet for quality operations (research, complex messages)
AI Website Crawl: Firecrawl API (for per-lead research)
Email Sending:    Resend API
WhatsApp:         Baileys (@whiskeysockets/baileys) via dedicated worker process
Payments:         Stripe (subscription billing + usage tracking)
Job Queue:        Bull + Redis (Upstash serverless Redis)
Hosting:          Vercel (Next.js app) + Railway (Baileys worker service)
File Storage:     Supabase Storage (for Excel exports)
```

---

## Database Schema (PostgreSQL via Supabase)

### Users (managed by Supabase Auth)
Supabase Auth handles the `auth.users` table automatically. We extend it with a `profiles` table.

```sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  plan TEXT DEFAULT 'free',                     -- free | starter | growth | agency
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  leads_used_this_cycle INTEGER DEFAULT 0,
  ai_credits_used_this_cycle INTEGER DEFAULT 0,
  wa_messages_used_this_cycle INTEGER DEFAULT 0,
  email_sends_used_this_cycle INTEGER DEFAULT 0,
  cycle_reset_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Scrape Jobs
```sql
CREATE TABLE scrape_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  query TEXT NOT NULL,                          -- "Coffee Shops"
  location TEXT NOT NULL,                       -- "London, UK"
  max_leads INTEGER DEFAULT 50,
  status TEXT DEFAULT 'pending',                -- pending | scraping | completed | failed
  total_results INTEGER DEFAULT 0,
  provider TEXT DEFAULT 'outscraper',           -- outscraper | apify
  provider_job_id TEXT,                         -- external API job reference
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
```

### Leads
```sql
CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  scrape_job_id UUID NOT NULL REFERENCES scrape_jobs(id) ON DELETE CASCADE,
  name TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  website TEXT,
  rating REAL,
  review_count INTEGER,
  category TEXT,
  latitude REAL,
  longitude REAL,
  google_maps_url TEXT,
  place_id TEXT,
  opening_hours TEXT,

  -- AI cleaning fields
  clean_status TEXT DEFAULT 'raw',              -- raw | cleaned | flagged | removed
  priority TEXT DEFAULT 'standard',             -- high_value | standard | low_priority
  phone_formatted TEXT,                         -- cleaned phone in E.164
  email_valid BOOLEAN,
  is_duplicate BOOLEAN DEFAULT FALSE,

  -- AI research fields
  research_status TEXT DEFAULT 'none',          -- none | in_progress | completed
  research_summary TEXT,                        -- AI-generated business summary
  research_pain_points TEXT,                    -- pain points from reviews
  research_decision_maker TEXT,                 -- found contact person
  research_score INTEGER,                       -- lead quality 1-10

  -- AI message crafting fields
  wa_message TEXT,                              -- crafted WhatsApp message
  email_subject TEXT,                           -- crafted email subject
  email_body TEXT,                              -- crafted email body
  message_crafted_at TIMESTAMPTZ,

  -- Outreach status
  has_whatsapp BOOLEAN,                         -- verified via onWhatsApp()
  wa_outreach_status TEXT DEFAULT 'pending',    -- pending | queued | sent | delivered | read | failed | skipped | nowa
  wa_sent_at TIMESTAMPTZ,
  wa_message_id TEXT,                           -- baileys message ID for tracking
  email_outreach_status TEXT DEFAULT 'pending', -- pending | queued | sent | delivered | opened | replied | bounced | failed
  email_sent_at TIMESTAMPTZ,
  email_message_id TEXT,                        -- resend message ID

  scraped_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_leads_user_id ON leads(user_id);
CREATE INDEX idx_leads_scrape_job_id ON leads(scrape_job_id);
CREATE INDEX idx_leads_wa_status ON leads(wa_outreach_status);
CREATE INDEX idx_leads_email_status ON leads(email_outreach_status);
```

### WhatsApp Sessions
```sql
CREATE TABLE wa_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  phone_number TEXT,
  status TEXT DEFAULT 'disconnected',           -- disconnected | qr_needed | connecting | connected
  auth_state JSONB,                             -- baileys auth state (encrypted)
  daily_sent INTEGER DEFAULT 0,
  daily_date DATE,
  connected_at TIMESTAMPTZ,
  last_active_at TIMESTAMPTZ
);
```

### Email Accounts
```sql
CREATE TABLE email_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  email_address TEXT NOT NULL,
  provider TEXT DEFAULT 'resend',               -- resend | smtp
  api_key_encrypted TEXT,                       -- encrypted Resend API key
  smtp_host TEXT,
  smtp_port INTEGER,
  smtp_user TEXT,
  smtp_pass_encrypted TEXT,
  is_verified BOOLEAN DEFAULT FALSE,
  daily_sent INTEGER DEFAULT 0,
  daily_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Email Campaigns
```sql
CREATE TABLE email_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  scrape_job_id UUID REFERENCES scrape_jobs(id),
  email_account_id UUID REFERENCES email_accounts(id),
  subject_template TEXT,
  body_template TEXT,
  status TEXT DEFAULT 'draft',                  -- draft | sending | paused | completed
  total_recipients INTEGER DEFAULT 0,
  sent_count INTEGER DEFAULT 0,
  opened_count INTEGER DEFAULT 0,
  replied_count INTEGER DEFAULT 0,
  bounced_count INTEGER DEFAULT 0,
  send_speed_seconds INTEGER DEFAULT 60,        -- delay between emails
  daily_limit INTEGER DEFAULT 200,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);
```

### AI Operations Log (for usage tracking and billing)
```sql
CREATE TABLE ai_operations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  operation_type TEXT NOT NULL,                  -- clean | research | craft_single | craft_bulk
  lead_id UUID REFERENCES leads(id),
  scrape_job_id UUID REFERENCES scrape_jobs(id),
  model_used TEXT,                              -- claude-haiku | claude-sonnet
  input_tokens INTEGER,
  output_tokens INTEGER,
  cost_usd REAL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## Features Specification

### Feature 1: User Authentication & Profiles

Users register and log in via Supabase Auth. On first login, a `profiles` row is created with plan `free`. The app uses Supabase Row Level Security (RLS) so every query is automatically scoped to the authenticated user — a user can never see another user's leads, jobs, or sessions.

**Pages:**
- `/login` — email/password + Google OAuth sign-in
- `/signup` — registration with email verification
- `/settings` — profile info, connected accounts, plan details, usage stats

**Auth protection:** All pages except `/`, `/login`, `/signup` require authentication. Use Next.js middleware to redirect unauthenticated users.

### Feature 2: Lead Scraping via Outscraper API

Users enter a business type, location, and desired lead count (5-500). The app calls the Outscraper API server-side, which handles all proxy, CAPTCHA, and anti-bot work. Results are stored in PostgreSQL.

**User flow:**
1. User navigates to `/scraper` dashboard
2. Enters: "Coffee Shops" + "London, UK" + "200 leads"
3. Clicks "Start Scraping"
4. Frontend polls for progress
5. Results appear in a sortable/filterable data table
6. User can export to Excel

**Backend flow:**
1. `POST /api/scrape` — validates plan limits, creates `scrape_jobs` record
2. Background job calls Outscraper API: `GET https://api.app.outscraper.com/maps/search-v3?query=Coffee+Shops+London+UK&limit=200`
3. Outscraper returns JSON array of businesses
4. Backend parses response, inserts into `leads` table
5. Updates `scrape_jobs.status = 'completed'`
6. Increments `profiles.leads_used_this_cycle`

**API routes:**
- `POST /api/scrape` — start scraping job
- `GET /api/scrape/[jobId]` — get job status + results
- `GET /api/scrape/jobs` — list user's scraping jobs
- `GET /api/scrape/export/[jobId]` — download Excel file

**Plan limits enforcement:** Before starting a scrape, check `profiles.leads_used_this_cycle` against plan limit. Reject with 403 if exceeded.

**Data fields extracted:** name, address, phone, email (if available from enrichment), website, rating, review_count, category, latitude, longitude, google_maps_url, place_id, opening_hours.

### Feature 3: AI Data Cleaning

Users clean their scraped leads using natural language AI prompts. Claude API processes the leads and applies the requested transformations.

**User flow:**
1. User selects a completed scrape job
2. Sees a "before" view of the data with quality indicators (missing fields, potential duplicates highlighted)
3. Types a natural language prompt: "Remove duplicates, fix phone numbers to international format, validate emails, flag businesses with rating below 4.0 as low priority, mark leads with both phone and email as high value"
4. Clicks "✨ Run AI Cleaning"
5. AI processes the leads in batches (50 leads per Claude API call)
6. Results show a "before/after" diff: green=clean, red=removed, blue=fixed, orange=flagged
7. User can undo all changes or accept and continue

**Backend flow:**
1. `POST /api/ai/clean` — accepts `{ scrapeJobId, prompt }`
2. Fetches all leads for that job from database
3. Sends leads in batches of 50 to Claude Haiku with the user's prompt + system instructions
4. Claude returns structured JSON with actions per lead: `{ leadId, action: 'keep' | 'remove' | 'flag', changes: { phone_formatted: '...', priority: '...', is_duplicate: true } }`
5. Updates each lead in database
6. Logs operation to `ai_operations` for usage tracking

**System prompt for Claude (cleaning):**
```
You are a data cleaning assistant. Given a list of business leads and a user instruction, return a JSON array with your recommended action for each lead. Actions: "keep" (no changes), "update" (fix fields), "flag" (mark for review), "remove" (duplicate or junk). For each lead, return: { id, action, changes: { field: newValue }, reason: "..." }. Be conservative — only remove clear duplicates. Format phone numbers to E.164. Validate email format (check for @, valid TLD). Respond ONLY with valid JSON.
```

**Quick action chips:** Pre-built prompts the user can click instead of typing:
- "Remove duplicates"
- "Fix phone number formats"
- "Validate email addresses"
- "Remove leads with no contact info"
- "Flag low-rated businesses"

### Feature 4: AI Lead Research (Per-Lead, Premium Action)

Users can deeply research a single lead. The AI crawls the lead's website, analyzes their Google reviews (from scraped data), and generates a research brief. This is a per-lead action, not bulk, because it costs ~$0.01-0.02 per lead.

**User flow:**
1. User clicks "🔍 Research" on a specific lead in the table
2. Loading state: "Researching Blue Bottle Coffee..."
3. AI crawls the business website via Firecrawl API
4. AI analyzes the crawled content + scraped reviews
5. Research card appears with:
   - Business summary (what they do, size, specialties)
   - Strengths (from positive reviews)
   - Pain points (from negative reviews)
   - Decision maker name and title (if found on website)
   - Lead quality score (1-10)
6. Research is saved to the lead record for future use in message crafting

**Backend flow:**
1. `POST /api/ai/research` — accepts `{ leadId }`
2. Fetches lead from database
3. If lead has a website: calls Firecrawl API to crawl it → returns markdown content
4. Sends crawled content + lead data (name, rating, reviews) to Claude Sonnet
5. Claude returns structured research brief as JSON
6. Updates lead record: `research_status = 'completed'`, fills research fields
7. Logs to `ai_operations`

**Usage limit:** Research counts against `ai_credits_used_this_cycle`. Each research call = 1 AI credit. Free plan gets 10 credits, Starter 100, Growth 500, Agency 2000.

### Feature 5: AI Message Crafting (Two Modes)

Users craft personalized outreach messages using AI. Two modes are available:

**Mode A — Craft for ONE lead:**
1. User clicks "✨ Craft" on a specific lead
2. A side panel opens showing the lead's data (and research brief if available)
3. User optionally writes a prompt: "Write a cold email offering web design services" or leaves it blank for auto-generation
4. AI generates a personalized WhatsApp message + email (subject + body) for that specific lead
5. If research data exists, AI uses it for hyper-personalization (references specific pain points, review quotes, decision maker name)
6. User can edit, regenerate, or approve the message
7. Approved messages are saved to the lead record (`wa_message`, `email_subject`, `email_body`)

**Mode B — Craft for ALL leads (bulk):**
1. User clicks "✨ Craft Messages for All" in the toolbar
2. A modal opens with:
   - Prompt field: user writes their value proposition and outreach goal
   - Variable chips: `{name}`, `{rating}`, `{reviews}`, `{category}`, `{address}` — clickable to insert
   - Channel selector: WhatsApp only / Email only / Both
   - Preview section showing 3 sample outputs before confirming
3. User writes prompt like: "I offer web design services for local businesses. Write a short WhatsApp message offering a free website audit. Use their rating and review count to personalize. Keep it under 100 words."
4. Clicks "Preview 3 Samples" — AI generates messages for 3 random leads, shown side-by-side
5. If happy, clicks "Generate for All (200 leads)"
6. AI processes leads in batches of 20, generating a UNIQUE message per lead (not just variable replacement — the entire message is rewritten so each one sounds different, avoiding spam detection)
7. Progress bar shows completion
8. All messages saved to lead records

**Backend flow:**
- `POST /api/ai/craft` — single lead: `{ leadId, prompt?, channel: 'whatsapp' | 'email' | 'both' }`
- `POST /api/ai/craft-bulk` — all leads: `{ scrapeJobId, prompt, channel, previewOnly?: boolean }`
- For preview: process 3 leads, return results without saving
- For bulk: queue background job, process in batches of 20
- Model: Claude Haiku for WhatsApp (shorter), Claude Sonnet for email (longer, more nuanced)

**System prompt for Claude (crafting):**
```
You are a cold outreach copywriter. Given a business lead's details and a user's value proposition, write a personalized outreach message. Rules:
- Reference specific details about the business (name, rating, review count, category)
- If research data is provided, reference specific pain points or strengths
- Keep WhatsApp messages under 100 words, conversational, with 1-2 emojis
- Keep cold emails professional, 150-200 words, with clear CTA
- Each message MUST be unique — vary sentence structure, opening, and CTA
- Do NOT use generic templates — write as if hand-typed by a real person
- Return JSON: { wa_message: "...", email_subject: "...", email_body: "..." }
```

### Feature 6: WhatsApp Outreach (Baileys)

Users connect their personal WhatsApp or WhatsApp Business App (free version) by scanning a QR code in the platform. Once connected, they can bulk send personalized messages.

**IMPORTANT:** This does NOT work with WhatsApp Business API (Meta-verified) accounts. Only personal WhatsApp and free WhatsApp Business App are supported via Baileys.

**Architecture:** Baileys runs as a **separate worker service** on Railway (not in Next.js API routes) because it maintains a persistent WebSocket connection. The Next.js app communicates with the worker via Redis (Bull queue).

```
Next.js (Vercel) ←→ Redis Queue (Upstash) ←→ Baileys Worker (Railway)
                                                    ↕
                                              WhatsApp Servers
```

**User flow:**

Connect:
1. User navigates to `/settings/whatsapp`
2. Sees a QR code generated by Baileys worker
3. Opens WhatsApp on phone → Settings → Linked Devices → Scan QR
4. Status changes to "✅ Connected" with phone number displayed
5. Session persists — user doesn't need to scan again unless logged out

Pre-send verification:
1. Before any sending, the system calls Baileys `onWhatsApp()` to verify which phone numbers are on WhatsApp
2. Leads without WhatsApp are auto-marked as `nowa`
3. User sees: "142 of 200 leads have WhatsApp — ready to send"

Single send:
1. User clicks "📨 Send" on a specific lead
2. If message is crafted: sends the crafted message
3. If no message: opens a compose panel where user types or generates a message
4. Message sent via Baileys, status updated to `sent`

Bulk send:
1. User clicks "📨 Send All via WhatsApp" in the toolbar
2. Confirmation modal: "Send to 142 leads with WhatsApp? Messages will be sent with 30-90 second random delays."
3. Bulk send starts as a background job via Redis queue
4. Progress panel shows: current lead, sent/total count, estimated time, pause/stop buttons
5. Each message sent with random 30-90 second delay between messages
6. Delivery status tracked: queued → sending → sent → delivered → read
7. Daily limit enforced: 50 messages/day per connected account (warn at 40, stop at 50)

**Safety controls:**
- Minimum 30 second delay between messages (not configurable lower)
- Daily limit: 50 messages (configurable up to plan max, default 50)
- Warning at 80% of daily limit
- Auto-pause if Baileys disconnects mid-send
- Human-like behavior: sends `composing` presence before each message (typing indicator)
- If user undoes a "sent" status, daily counter is NOT decremented

**API routes:**
- `POST /api/whatsapp/connect` — initiates Baileys session, returns QR
- `GET /api/whatsapp/status` — session status + connected phone
- `GET /api/whatsapp/qr` — current QR code as data URI
- `POST /api/whatsapp/disconnect` — disconnects session
- `POST /api/whatsapp/verify` — bulk verify phone numbers via onWhatsApp()
- `POST /api/whatsapp/send` — single message send `{ leadId }`
- `POST /api/whatsapp/bulk-send` — bulk send `{ scrapeJobId }`
- `POST /api/whatsapp/bulk-send/pause` — pause active bulk send
- `POST /api/whatsapp/bulk-send/stop` — stop active bulk send
- `GET /api/whatsapp/send-progress/[jobId]` — poll bulk send progress

### Feature 7: Cold Email Outreach

Users connect their email (via Resend API key or custom SMTP) and send personalized cold email campaigns.

**User flow:**

Connect email:
1. User navigates to `/settings/email`
2. Enters Resend API key (or SMTP credentials)
3. System verifies connection by sending a test email
4. Email account saved and marked as verified

Create campaign:
1. User navigates to `/email-outreach`
2. Clicks "New Campaign"
3. Selects a scrape job (leads source)
4. Configures: campaign name, from email, subject template, body template
5. If messages are already AI-crafted: option to "Use AI-crafted messages" (uses per-lead `email_subject` and `email_body` from the leads table)
6. If not: user writes a template with variables `{name}`, `{rating}`, etc. and optionally generates AI messages in bulk
7. Sets send speed (1 email per 30-120 seconds) and daily limit (50-500)
8. Previews 3 sample emails with real lead data
9. Clicks "Start Campaign"

Send execution:
1. Campaign runs as a background job via Bull queue
2. Emails sent via Resend API (or SMTP) with configured delays
3. Each sent email tracked: delivered, opened (via pixel tracking), replied (via webhook), bounced
4. Campaign dashboard shows real-time stats: sent, delivered, opened, replied, bounced with percentages
5. Pause/resume/stop controls

**API routes:**
- `POST /api/email/accounts` — add email account
- `GET /api/email/accounts` — list connected accounts
- `DELETE /api/email/accounts/[id]` — remove account
- `POST /api/email/campaigns` — create campaign
- `GET /api/email/campaigns` — list campaigns
- `GET /api/email/campaigns/[id]` — campaign detail + stats
- `POST /api/email/campaigns/[id]/start` — start sending
- `POST /api/email/campaigns/[id]/pause` — pause
- `POST /api/email/campaigns/[id]/stop` — stop
- `GET /api/email/campaigns/[id]/progress` — real-time progress

**Resend webhook:** Configure webhook URL in Resend dashboard to receive delivery, open, and bounce events. Endpoint: `POST /api/webhooks/resend` — updates lead's `email_outreach_status`.

### Feature 8: Stripe Billing & Plan Management

Subscription billing via Stripe with four tiers. Usage is tracked per billing cycle and resets when the subscription renews.

**Plans:**

| | Free | Starter ($29/mo) | Growth ($79/mo) | Agency ($199/mo) |
|---|---|---|---|---|
| Leads/month | 50 | 500 | 2,000 | 10,000 |
| AI credits/month | 10 | 100 | 500 | 2,000 |
| WA messages/month | 0 | 200 | 1,000 | 5,000 |
| Email sends/month | 0 | 500 | 2,000 | 10,000 |
| WA accounts | 0 | 1 | 3 | 10 |
| Email accounts | 0 | 1 | 3 | 10 |
| Excel export | ✅ | ✅ | ✅ | ✅ |
| AI cleaning | ✅ | ✅ | ✅ | ✅ |
| AI message crafting | ✅ | ✅ | ✅ | ✅ |
| AI research per lead | ✅ (10/mo) | ✅ | ✅ | ✅ |
| Bulk WhatsApp send | ❌ | ✅ | ✅ | ✅ |
| Email campaigns | ❌ | ✅ | ✅ | ✅ |
| Priority support | ❌ | ❌ | ✅ | ✅ |
| API access | ❌ | ❌ | ❌ | ✅ |

**Stripe integration:**
- Create Stripe products + prices for each plan
- Checkout: user clicks "Upgrade" → Stripe Checkout Session → redirect to Stripe → payment → redirect back
- Webhook: `POST /api/webhooks/stripe` — handles `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`
- On subscription renewal: reset `leads_used_this_cycle`, `ai_credits_used_this_cycle`, etc. to 0
- On downgrade/cancel: keep data but enforce lower limits
- Customer portal: link to Stripe Customer Portal for plan management

**Usage enforcement:** Every API route that consumes resources checks the user's plan limits before proceeding. If exceeded, return 403 with `{ error: "Plan limit reached", limit: "leads", used: 500, max: 500, upgrade_url: "/pricing" }`.

### Feature 9: Dashboard & Navigation

**Persistent navigation** across all authenticated pages:

```
┌──────────────────────────────────────────────────────────┐
│ 🔵 LeadFlow AI    [Scraper] [AI Studio] [WhatsApp]      │
│                   [Email] [Settings]        [Avatar ▼]   │
└──────────────────────────────────────────────────────────┘
```

**Pages:**
- `/dashboard` — overview: recent jobs, usage stats, quick actions
- `/scraper` — scrape leads, view results, export
- `/ai-studio` — AI cleaning, research, message crafting (unified AI workspace)
- `/whatsapp` — WhatsApp outreach: connection, send, bulk send, tracking
- `/email` — email campaigns: create, send, track
- `/settings` — profile, billing, connected accounts (WhatsApp + email)
- `/settings/billing` — current plan, usage meters, upgrade/downgrade

**Dashboard widgets:**
- Plan usage meters (leads, AI credits, WA messages, emails — circular progress bars)
- Recent scrape jobs list
- Active campaigns status (WhatsApp + email)
- Quick action buttons: "New Scrape", "Connect WhatsApp", "New Email Campaign"

---

## API Architecture Summary

All API routes are Next.js App Router route handlers under `src/app/api/`. Every route:
1. Checks authentication via Supabase `createRouteHandlerClient`
2. Checks plan limits for resource-consuming operations
3. Returns JSON via `NextResponse.json()`
4. Uses try-catch with proper error responses (400, 401, 403, 500)

**Background jobs** (scraping, AI bulk operations, WhatsApp bulk send, email campaigns) run via Bull queue on Redis. The Next.js API route enqueues the job and returns immediately. Frontend polls progress endpoints.

**The Baileys worker** is a separate Node.js process deployed on Railway. It connects to the same Redis and PostgreSQL instances. It listens for WhatsApp-related jobs (connect, verify, send) and maintains persistent WebSocket connections to WhatsApp servers.

---

## File Structure

```
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── signup/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx                 ← authenticated layout with nav
│   │   ├── dashboard/page.tsx         ← overview dashboard
│   │   ├── scraper/page.tsx           ← scraping dashboard
│   │   ├── ai-studio/page.tsx         ← AI cleaning, research, crafting
│   │   ├── whatsapp/page.tsx          ← WhatsApp outreach
│   │   ├── email/page.tsx             ← email campaigns
│   │   ├── email/[campaignId]/page.tsx
│   │   └── settings/
│   │       ├── page.tsx               ← general settings
│   │       ├── billing/page.tsx       ← plan & usage
│   │       ├── whatsapp/page.tsx      ← WA connection
│   │       └── email/page.tsx         ← email accounts
│   ├── api/
│   │   ├── scrape/
│   │   │   ├── route.ts               ← POST start, GET list jobs
│   │   │   ├── [jobId]/route.ts       ← GET job detail + leads
│   │   │   └── export/[jobId]/route.ts ← GET Excel download
│   │   ├── leads/
│   │   │   ├── route.ts               ← GET leads with filters
│   │   │   └── [leadId]/route.ts      ← GET/PATCH single lead
│   │   ├── ai/
│   │   │   ├── clean/route.ts         ← POST run cleaning
│   │   │   ├── research/route.ts      ← POST research one lead
│   │   │   ├── craft/route.ts         ← POST craft for one lead
│   │   │   └── craft-bulk/route.ts    ← POST craft for all leads
│   │   ├── whatsapp/
│   │   │   ├── connect/route.ts       ← POST initiate session
│   │   │   ├── status/route.ts        ← GET session status
│   │   │   ├── qr/route.ts            ← GET current QR
│   │   │   ├── disconnect/route.ts    ← POST disconnect
│   │   │   ├── verify/route.ts        ← POST verify numbers
│   │   │   ├── send/route.ts          ← POST single send
│   │   │   ├── bulk-send/route.ts     ← POST start bulk
│   │   │   ├── bulk-send/pause/route.ts
│   │   │   ├── bulk-send/stop/route.ts
│   │   │   └── send-progress/[jobId]/route.ts
│   │   ├── email/
│   │   │   ├── accounts/route.ts      ← POST/GET email accounts
│   │   │   ├── accounts/[id]/route.ts ← DELETE
│   │   │   ├── campaigns/route.ts     ← POST/GET campaigns
│   │   │   ├── campaigns/[id]/route.ts ← GET detail
│   │   │   ├── campaigns/[id]/start/route.ts
│   │   │   ├── campaigns/[id]/pause/route.ts
│   │   │   ├── campaigns/[id]/stop/route.ts
│   │   │   └── campaigns/[id]/progress/route.ts
│   │   ├── billing/
│   │   │   ├── checkout/route.ts      ← POST create Stripe checkout
│   │   │   ├── portal/route.ts        ← POST Stripe customer portal
│   │   │   └── usage/route.ts         ← GET current usage
│   │   └── webhooks/
│   │       ├── stripe/route.ts        ← POST Stripe webhooks
│   │       └── resend/route.ts        ← POST Resend webhooks
│   ├── page.tsx                       ← Landing page (public)
│   ├── layout.tsx                     ← Root layout
│   └── globals.css
├── components/
│   ├── ui/                            ← shadcn/ui components
│   ├── nav/                           ← navigation components
│   ├── scraper/                       ← scraping UI components
│   ├── ai/                            ← AI studio components
│   ├── whatsapp/                      ← WhatsApp UI components
│   └── email/                         ← email campaign components
├── lib/
│   ├── supabase/
│   │   ├── client.ts                  ← browser client
│   │   ├── server.ts                  ← server client
│   │   └── middleware.ts              ← auth middleware
│   ├── scraping/
│   │   ├── outscraper.ts              ← Outscraper API client
│   │   └── types.ts
│   ├── ai/
│   │   ├── claude.ts                  ← Claude API client wrapper
│   │   ├── cleaner.ts                 ← cleaning logic + prompts
│   │   ├── researcher.ts             ← research logic + prompts
│   │   └── crafter.ts                ← message crafting logic + prompts
│   ├── whatsapp/
│   │   ├── types.ts
│   │   └── client.ts                  ← Redis queue interface for WA worker
│   ├── email/
│   │   ├── resend.ts                  ← Resend API client
│   │   └── types.ts
│   ├── billing/
│   │   ├── stripe.ts                  ← Stripe helpers
│   │   ├── plans.ts                   ← plan definitions + limits
│   │   └── usage.ts                   ← usage checking + enforcement
│   ├── queue/
│   │   └── bull.ts                    ← Bull queue setup with Upstash Redis
│   └── utils/
│       ├── phone.ts                   ← phone number formatting
│       └── excel.ts                   ← Excel export with ExcelJS
├── middleware.ts                       ← Next.js middleware for auth
└── types/
    └── index.ts                       ← shared TypeScript types

# Separate repo or directory for Baileys worker:
worker/
├── index.ts                           ← main worker entry
├── session-manager.ts                 ← Baileys session lifecycle
├── message-sender.ts                  ← send + verify logic
├── queue-handler.ts                   ← Bull queue consumer
└── package.json
```

---

## External Service Configuration

### Environment Variables
```
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Outscraper
OUTSCRAPER_API_KEY=

# Claude / Anthropic
ANTHROPIC_API_KEY=

# Firecrawl
FIRECRAWL_API_KEY=

# Resend
RESEND_API_KEY=

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

# Redis (Upstash)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# App
NEXT_PUBLIC_APP_URL=https://leadflow.ai
```

---

## Security & Multi-tenancy

1. **Row Level Security (RLS):** Every Supabase table has RLS policies ensuring users can only access their own data. Policies: `SELECT`, `INSERT`, `UPDATE`, `DELETE` where `user_id = auth.uid()`.
2. **API key encryption:** Resend API keys and SMTP passwords are encrypted at rest using AES-256 before storing in the database.
3. **Webhook verification:** Stripe webhooks verified via `stripe.webhooks.constructEvent()`. Resend webhooks verified via signature header.
4. **Rate limiting:** API routes rate-limited per user via Upstash Redis ratelimiter (e.g., 60 requests/minute).
5. **CORS:** Only allow requests from the app's own domain.

---

## Assumptions

- Outscraper is the primary and only scraping provider. No Playwright, no fallback scraper.
- Baileys runs as a separate worker process, NOT inside Next.js API routes.
- Free tier users can scrape and use AI but cannot bulk send (WhatsApp or email). They can view wa.me links for manual sending.
- AI research per lead is a premium action that consumes AI credits.
- AI bulk message crafting generates truly unique messages per lead (not just variable substitution) to avoid spam detection.
- WhatsApp delivery tracking (delivered, read) depends on Baileys events which are best-effort, not guaranteed.
- Email open tracking uses a tracking pixel embedded in the email HTML.
- Email reply tracking relies on Resend webhook events.
- The landing page at `/` remains public and includes the waitlist form connected to Firebase (already built separately).
- This spec does NOT cover the landing page — only the authenticated SaaS application.

## Out of Scope

- WhatsApp Business API (Meta-verified) integration — future feature
- SMS outreach
- LinkedIn outreach
- Multi-language UI (English only for now)
- Team/org accounts with multiple users sharing data
- Custom domain email sending
- Email warmup service
- A/B testing for messages (can be added later)
- API access for Agency plan (future)
- Mobile app
```