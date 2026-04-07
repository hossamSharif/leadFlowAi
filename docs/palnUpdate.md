 

## Specification Reference

Feature Branch: `002-leadflow-cloud-saas`
Spec: "LeadFlow AI Cloud SaaS Platform" — full transformation from local-only app to multi-tenant cloud SaaS.

## Current Codebase State

Local-only Next.js 14 app with:
- Playwright-based Google Maps scraper (being replaced with Apify API)
- SQLite database (being replaced with PostgreSQL via Supabase)
- WhatsApp sending via Baileys (QR scan + bulk send — keeping this, moving to separate worker)
- Single page dashboard at `/`
- No authentication, no payments, no multi-tenancy
- TypeScript throughout, Tailwind CSS styling

This plan covers a **complete rewrite/migration** from local tool to production SaaS. The local codebase provides reference patterns but most code will be new.

## Tech Stack (Finalized in Spec)

- **Frontend:** Next.js 14 (App Router) + React 18 + TypeScript + Tailwind CSS + shadcn/ui
- **Database:** PostgreSQL via Supabase (replaces SQLite)
- **Auth:** Supabase Auth (email/password + Google OAuth)
- **Scraping:** Apify API (Google Maps scraping actors) — 100% API, no Playwright
- **AI:** Anthropic Claude API (Sonnet for cleaning/crafting, Opus for research)
- **Website Crawl:** Firecrawl API (for per-lead research)
- **Email Sending:** Resend API
- **WhatsApp:** Baileys (@whiskeysockets/baileys) on dedicated Railway worker
- **Payments:** Stripe (Checkout + Billing)
- **Job Queue:** Bull + Redis (Upstash)
- **Hosting:** Vercel (Next.js) + Railway (Baileys worker)

## Implementation Constraints

1. **No breaking the landing page:** The public landing page at `/` with Firebase waitlist already exists and must not be disrupted. Authenticated app lives under route groups.
2. **Supabase RLS everywhere:** Every table must have Row Level Security policies. No server-side query should bypass RLS except service-role operations (webhooks, background jobs).
3. **Incremental delivery:** Each task must produce a deployable, testable state. No task should leave the app broken.
4. **Background jobs via Bull + Redis:** All long-running operations (scraping, AI batch, bulk send, email campaigns) run as background jobs. API routes enqueue and return immediately. Frontend polls progress.
5. **Baileys as separate process:** WhatsApp worker is a standalone Node.js service on Railway, sharing the same Supabase DB and Upstash Redis. It is NOT inside Next.js API routes.
6. **Plan limit enforcement:** Every resource-consuming API route must check plan limits before proceeding. Use a shared utility function.
7. **Consistent API patterns:** All routes use `NextResponse.json()`, try-catch, Supabase auth checks, and standard error shapes: `{ error: string, code?: string }`.
8. **shadcn/ui components:** Use shadcn/ui for all UI elements (buttons, inputs, tables, cards, dialogs, dropdowns, progress bars, badges). Install components as needed per task.

---

## Task Breakdown

### Phase 1: Foundation (Infrastructure + Auth + Database)

These tasks set up the entire cloud infrastructure. Nothing else can start until these are done.

**Task 1 — Project Scaffolding + Supabase + Environment**

Set up the new project structure from scratch (or restructure the existing repo).

- Initialize Next.js 14 project with App Router, TypeScript, Tailwind CSS
- Install and configure shadcn/ui (run `npx shadcn-ui@latest init`)
- Set up Supabase project: create new project in Supabase dashboard
- Configure environment variables (`.env.local`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Install Supabase client: `@supabase/supabase-js`, `@supabase/ssr`
- Create `src/lib/supabase/client.ts` (browser client) and `src/lib/supabase/server.ts` (server client using `createServerClient`)
- Create `src/types/index.ts` with all TypeScript interfaces matching the database schema from the spec (Profile, ScrapeJob, Lead, WaSession, EmailAccount, EmailCampaign, AiOperation)
- Create `.env.example` documenting all required env vars
- Verify: `npm run dev` starts without errors, Supabase client connects

**Task 2 — Database Schema + Row Level Security**

Create all PostgreSQL tables and RLS policies in Supabase.

- Write SQL migration file covering all 7 tables from the spec: `profiles`, `scrape_jobs`, `leads`, `wa_sessions`, `email_accounts`, `email_campaigns`, `ai_operations`
- Include all indexes: `idx_leads_user_id`, `idx_leads_scrape_job_id`, `idx_leads_wa_status`, `idx_leads_email_status`
- Create a database trigger function: on `auth.users` insert → auto-create `profiles` row with `plan = 'free'` and default zero usage counters
- Write RLS policies for every table:
  - `profiles`: users can SELECT/UPDATE their own row only
  - `scrape_jobs`: users can SELECT/INSERT/UPDATE their own jobs
  - `leads`: users can SELECT/INSERT/UPDATE/DELETE their own leads
  - `wa_sessions`: users can SELECT/INSERT/UPDATE/DELETE their own sessions
  - `email_accounts`: users can SELECT/INSERT/UPDATE/DELETE their own accounts
  - `email_campaigns`: users can SELECT/INSERT/UPDATE their own campaigns
  - `ai_operations`: users can SELECT/INSERT their own operations
- Enable RLS on all tables
- Run migration via Supabase SQL editor or migration tool
- Verify: manually insert test data, confirm RLS blocks cross-user access

**Task 3 — Authentication (Supabase Auth + Pages + Middleware)**

Implement user registration, login, and session management.

- Create route group: `src/app/(auth)/` for login/signup pages
- Create `src/app/(auth)/login/page.tsx`: email/password form + "Sign in with Google" button + link to signup
- Create `src/app/(auth)/signup/page.tsx`: registration form with email, password, full name + "Sign up with Google" + link to login
- Create `src/app/(auth)/callback/route.ts`: Supabase OAuth callback handler
- Implement Supabase Auth flows: `supabase.auth.signUp()`, `supabase.auth.signInWithPassword()`, `supabase.auth.signInWithOAuth({ provider: 'google' })`
- Create `src/middleware.ts`: Next.js middleware that checks Supabase session on every request to protected routes, redirects unauthenticated users to `/login`
- Create `src/lib/supabase/middleware.ts`: helper for refreshing auth tokens in middleware
- Create authenticated route group: `src/app/(dashboard)/` — all protected pages go here
- Create `src/app/(dashboard)/layout.tsx`: shared layout with navigation (placeholder for now)
- Create `src/app/(dashboard)/dashboard/page.tsx`: simple "Welcome, {name}" placeholder
- After login, redirect to `/dashboard`
- After logout, redirect to `/login`
- Verify: register new user → profile auto-created in DB → login → see dashboard → logout → redirected → cannot access `/dashboard` without auth

**Task 4 — Navigation + Layout Shell**

Build the persistent navigation and page layout for all authenticated pages.

- Create `src/components/nav/Sidebar.tsx` or `TopNav.tsx`: persistent navigation component with links to:
  - Dashboard (`/dashboard`)
  - Scraper (`/scraper`)
  - AI Studio (`/ai-studio`)
  - WhatsApp (`/whatsapp`)
  - Email (`/email`)
  - Settings (`/settings`)
- Highlight active page using `usePathname()`
- Add user avatar dropdown (top-right): profile name, current plan badge, "Settings" link, "Logout" button
- Update `src/app/(dashboard)/layout.tsx` to include navigation
- Create placeholder `page.tsx` for each route: `/scraper`, `/ai-studio`, `/whatsapp`, `/email`, `/settings`
- Style: white background, clean layout, ice-blue accents, consistent with landing page design system
- Mobile responsive: collapsible sidebar or hamburger menu on small screens
- Verify: click every nav link → correct page loads → active state highlighted → logout works

### Phase 2: Core Feature — Lead Scraping via Apify

**Task 5 — Apify API Client + Scraping Backend**

Build the server-side scraping pipeline using Apify API.

- Install Apify client: `apify-client`
- Create `src/lib/scraping/apify.ts`: Apify API client wrapper
  - `startScrapeJob(query, location, maxLeads)`: calls Apify Google Maps actor, returns `runId`
  - `pollScrapeJob(runId)`: checks actor run status
  - `getScrapeResults(datasetId)`: fetches results from Apify dataset
  - Map Apify output fields to internal Lead schema
- Create `src/lib/billing/plans.ts`: plan definitions with limits:
  ```typescript
  const PLANS = {
    free: { leads: 50, aiCredits: 10, waMessages: 0, emailSends: 0, waAccounts: 0, emailAccounts: 0 },
    starter: { leads: 500, aiCredits: 100, waMessages: 200, emailSends: 500, waAccounts: 1, emailAccounts: 1 },
    growth: { leads: 2000, aiCredits: 500, waMessages: 1000, emailSends: 2000, waAccounts: 3, emailAccounts: 3 },
    agency: { leads: 10000, aiCredits: 2000, waMessages: 5000, emailSends: 10000, waAccounts: 10, emailAccounts: 10 },
  }
  ```
- Create `src/lib/billing/usage.ts`: `checkUsage(userId, resource, amount)` — queries `profiles` table, returns `{ allowed: boolean, used: number, limit: number }`
- Create `src/lib/queue/bull.ts`: Bull queue setup with Upstash Redis connection
- Create API routes:
  - `POST /api/scrape` — validate inputs, check plan limits, create `scrape_jobs` record, enqueue background job, return `jobId`
  - `GET /api/scrape/[jobId]` — return job status + leads if completed
  - `GET /api/scrape/jobs` — list user's scrape jobs (paginated, newest first)
- Create background job handler: `src/lib/scraping/job-handler.ts`
  - Receives job from Bull queue
  - Calls Apify: start actor → poll until done → fetch results
  - Parses results, inserts leads into `leads` table
  - Updates `scrape_jobs.status` and `profiles.leads_used_this_cycle`
- Add environment variable: `APIFY_API_TOKEN`
- Verify: call `POST /api/scrape` → job created → background processes → leads appear in DB

**Task 6 — Scraper Dashboard UI**

Build the scraper page with search form, progress tracking, and results table.

- Create `src/app/(dashboard)/scraper/page.tsx`
- **Search form card:** three inputs (Business Type, Location, Number of Leads) + "Start Scraping" button
  - Number of Leads: number input, min 5, max 500, default 50
  - Validation: all fields required, show plan limit remaining
  - On submit: call `POST /api/scrape`, receive `jobId`, start polling
- **Progress section:** shown during active scrape
  - Progress bar, status text, estimated time
  - Poll `GET /api/scrape/[jobId]` every 3 seconds
- **Results table:** shown after completion using shadcn/ui DataTable
  - Columns: #, Name, Category, Rating (stars), Phone, Email, Website, Address
  - Sortable by: name, rating, review count
  - Filterable: search by name/address, filter by "Has Phone", "Has Email", "Has Website"
  - Missing data shows gray dash "—"
  - Pagination: 25 rows per page
- **Jobs history:** collapsible section showing past scrape jobs with status badges + "View Results" button
- **Export button:** "Export to Excel" — calls `GET /api/scrape/export/[jobId]`
- Install shadcn/ui components needed: `button`, `input`, `card`, `table`, `badge`, `progress`, `dialog`, `select`
- Verify: submit search → see progress → table appears → sort/filter works → export downloads .xlsx

**Task 7 — Excel Export**

Create the Excel export endpoint.

- Install `exceljs`
- Create `src/lib/utils/excel.ts`: `generateExcel(leads, jobMetadata)` — produces formatted Excel buffer
  - Sheet 1 "Leads": all lead columns with header styling (blue header, frozen row, auto-filter, alternating row colors)
  - Sheet 2 "Summary": query, location, total results, average rating, date
- Create `GET /api/scrape/export/[jobId]` — fetch leads for job, generate Excel, return as downloadable file with `Content-Disposition` header
- Verify: click export → .xlsx downloads → open in Excel → data is formatted correctly

### Phase 3: AI Pipeline

**Task 8 — Claude API Client + AI Cleaning Backend**

Build the AI cleaning pipeline.

- Install `@anthropic-ai/sdk`
- Create `src/lib/ai/claude.ts`: Claude API client wrapper
  - `callClaude(model, systemPrompt, userMessage, options)`: generic wrapper handling API calls, token counting, error handling
  - Model constants: `CLAUDE_SONNET`, `CLAUDE_OPUS` (or latest model strings)
- Create `src/lib/ai/cleaner.ts`: cleaning logic
  - `cleanLeads(leads, userPrompt)`: splits leads into batches of 50, sends each batch to Claude Sonnet with the system prompt from the spec, parses structured JSON response
  - Returns: `Array<{ leadId, action, changes, reason }>`
  - Handles JSON parsing errors (retry once with stricter prompt if Claude returns invalid JSON)
- Create API routes:
  - `POST /api/ai/clean` — accepts `{ scrapeJobId, prompt }`, checks AI credit limits, enqueues cleaning job
  - `GET /api/ai/clean/[jobId]` — poll cleaning progress + results
- Background job handler:
  - Fetches all leads for the job
  - Processes in batches of 50 via Claude
  - Updates each lead's `clean_status`, `priority`, `phone_formatted`, `email_valid`, `is_duplicate`
  - Logs each AI call to `ai_operations` with token counts
  - Increments `profiles.ai_credits_used_this_cycle`
- Add environment variable: `ANTHROPIC_API_KEY`
- Verify: POST cleaning request → leads processed → fields updated → ai_operations logged

**Task 9 — AI Cleaning UI**

Build the AI cleaning interface in the AI Studio page.

- Create `src/app/(dashboard)/ai-studio/page.tsx` — tabbed interface: "Clean" | "Research" | "Craft"
- **Clean tab:**
  - Job selector dropdown: lists completed scrape jobs
  - Data quality overview bar (before cleaning): shows % with phone, % with email, duplicates detected
  - Prompt textarea with purple left border + "AI ✨" badge
  - Quick action chips below textarea: "Remove duplicates", "Fix phone formats", "Validate emails", "Remove empty contacts", "Flag low ratings"
  - "✨ Run AI Cleaning" button
  - Progress indicator during processing
  - Results: before/after table view
    - Toggle: "Before" | "After"
    - Status column with icons: ✓ clean, 🔧 fixed, ⚠️ flagged, 🗑 removed
    - Changed cells highlighted in blue
    - Removed rows shown with strikethrough at lower opacity
    - Priority badges: "High Value ★" (gold), "Standard" (gray), "Low Priority ↓" (orange)
  - Action bar: "↩ Undo All Changes" (outline) + "✅ Apply Changes" (blue solid)
  - Summary card: counts of removed, fixed, categorized leads
- Verify: select job → type prompt → run → see before/after diff → accept or undo

**Task 10 — AI Research Backend + UI**

Build the per-lead research feature.

- Install Firecrawl client or use REST API
- Create `src/lib/ai/researcher.ts`:
  - `researchLead(lead)`: 
    1. If lead has website → call Firecrawl API to crawl, get markdown content
    2. Build prompt with lead data (name, rating, reviews, category, address) + crawled content
    3. Call Claude Opus for deep analysis
    4. Parse structured response: `{ summary, strengths, painPoints, decisionMaker, qualityScore }`
    5. Return research brief
- Create API route: `POST /api/ai/research` — accepts `{ leadId }`, checks AI credits, runs research, saves to lead record
- Add environment variable: `FIRECRAWL_API_KEY`
- **UI (Research tab in AI Studio or inline in lead table):**
  - "🔍 Research" button on each lead row in the data table
  - Clicking opens a side panel or modal showing:
    - Loading state: "Researching {business name}..."
    - Research card with sections: Summary, Strengths, Pain Points, Decision Maker, Quality Score (1-10 with visual indicator)
  - Research results persist — show "Researched ✓" badge on leads that have been researched
  - If lead has no website: show note "Research based on available data only (no website found)"
- Verify: click Research on a lead → loading → card appears with summary + score → data saved → badge shows

**Task 11 — AI Message Crafting Backend**

Build both single and bulk message crafting.

- Create `src/lib/ai/crafter.ts`:
  - `craftSingleMessage(lead, prompt, channel)`:
    1. Build context from lead data + research (if available)
    2. Call Claude Sonnet (WhatsApp — shorter) or Claude Opus (email — longer)
    3. Return: `{ waMessage, emailSubject, emailBody }`
  - `craftBulkMessages(leads, prompt, channel, previewOnly)`:
    1. If `previewOnly`: pick 3 random leads, craft for those only, return previews
    2. Otherwise: process in batches of 20
    3. Each lead gets a UNIQUE message (system prompt instructs Claude to vary structure, opening, CTA)
    4. Save crafted messages to lead records
    5. Log to `ai_operations`
- Create API routes:
  - `POST /api/ai/craft` — single lead: `{ leadId, prompt?, channel }`
  - `POST /api/ai/craft-bulk` — bulk: `{ scrapeJobId, prompt, channel, previewOnly? }`
  - `GET /api/ai/craft-bulk/[jobId]` — poll bulk crafting progress
- Verify: craft single → message saved to lead → craft bulk preview → see 3 samples → confirm → all leads get unique messages

**Task 12 — AI Crafting UI**

Build the message crafting interface.

- **Craft tab in AI Studio:**
  - Job selector dropdown
  - Channel selector: "WhatsApp" | "Email" | "Both"
  - Prompt textarea: user writes their value proposition / outreach goal
  - Variable chips: `{name}`, `{rating}`, `{reviews}`, `{category}`, `{address}` — clickable to insert into prompt
- **Single craft mode:**
  - Accessible from lead table: "✨ Craft" button per lead
  - Opens side panel with lead details (+ research card if available)
  - Prompt input (optional — auto-generates if blank)
  - "Generate" button → shows message preview (WhatsApp bubble + email format)
  - "Edit" toggle to manually edit the generated message
  - "Regenerate" button to try again
  - "✅ Approve" to save
- **Bulk craft mode:**
  - "✨ Craft Messages for All" button in toolbar
  - Modal: prompt field + channel selector + variable chips
  - "Preview 3 Samples" button → shows 3 side-by-side message previews with different leads
  - "Generate for All ({count} leads)" button → progress bar → completion
  - Badge on leads table showing which leads have crafted messages: "Message Ready ✓"
- Verify: single craft → preview → approve → bulk craft → preview 3 → generate all → badges appear

### Phase 4: WhatsApp Outreach

**Task 13 — Baileys Worker Service (Separate Process)**

Build the standalone Baileys worker that runs on Railway.

- Create `worker/` directory (separate from Next.js app) with its own `package.json`
- Dependencies: `@whiskeysockets/baileys`, `bull`, `ioredis`, `@supabase/supabase-js`, `pino`, `qrcode`
- Create `worker/index.ts`: main entry — connects to Redis, starts Bull queue consumer
- Create `worker/session-manager.ts`:
  - `initSession(userId)`: create Baileys socket, generate QR, emit to Redis pub/sub
  - `getSessionStatus(userId)`: return current status
  - `disconnectSession(userId)`: clean disconnect
  - Auth state: store in Supabase `wa_sessions.auth_state` (JSONB, encrypted)
  - Auto-reconnect on non-logout disconnects
  - Multi-user: manage multiple sessions concurrently (one per user)
- Create `worker/message-sender.ts`:
  - `verifyNumbers(sessionId, phones[])`: call `onWhatsApp()` in batches of 50
  - `sendMessage(sessionId, phone, text)`: send presence 'composing' → wait 2-3s → send message → return delivery status
  - `bulkSend(sessionId, leads[], delayRange)`: sequential send with random delays, emit progress to Redis
- Create `worker/queue-handler.ts`: Bull job consumer handling:
  - `whatsapp:connect` → initSession
  - `whatsapp:disconnect` → disconnectSession
  - `whatsapp:verify` → verifyNumbers
  - `whatsapp:send` → sendMessage
  - `whatsapp:bulk-send` → bulkSend (with pause/stop support via Redis flags)
- Create `worker/Dockerfile` for Railway deployment
- Verify: worker starts → connects to Redis → processes a test job

**Task 14 — WhatsApp API Routes (Next.js Side)**

Build the API routes that communicate with the Baileys worker via Redis.

- Create `src/lib/whatsapp/client.ts`: Redis-based client for communicating with worker
  - `requestConnect(userId)`: enqueue connect job, subscribe to QR events
  - `getStatus(userId)`: query session status from DB
  - `getQR(userId)`: get latest QR from Redis pub/sub
  - `requestVerify(userId, scrapeJobId)`: enqueue verify job
  - `requestSend(userId, leadId)`: enqueue single send
  - `requestBulkSend(userId, scrapeJobId)`: enqueue bulk send
  - `requestPause/Stop(userId)`: set Redis flag that worker reads
  - `getProgress(userId, jobId)`: read progress from Redis
- Create API routes (as listed in the spec):
  - `POST /api/whatsapp/connect`
  - `GET /api/whatsapp/status`
  - `GET /api/whatsapp/qr`
  - `POST /api/whatsapp/disconnect`
  - `POST /api/whatsapp/verify`
  - `POST /api/whatsapp/send`
  - `POST /api/whatsapp/bulk-send`
  - `POST /api/whatsapp/bulk-send/pause`
  - `POST /api/whatsapp/bulk-send/stop`
  - `GET /api/whatsapp/send-progress/[jobId]`
- All routes: check auth, check plan limits (connected accounts, message limits), check WhatsApp session exists
- Verify: API routes respond correctly, jobs enqueued to Redis, worker picks them up

**Task 15 — WhatsApp UI**

Build the WhatsApp outreach page.

- Create `src/app/(dashboard)/whatsapp/page.tsx` — two-column layout:
- **Left sidebar:**
  - Connection card: QR code display or "✅ Connected: +44 xxx" with disconnect button
  - Job selector: pick a completed scrape job
  - Daily send counter: "{count} / 50 sent today" with progress bar
  - Warning banner at 80% limit
- **Right content:**
  - Stats bar: Total | Has WhatsApp ✅ | Pending | Sent | Failed | No WA ❌
  - "Verify Numbers" button — runs onWhatsApp() check, updates lead badges
  - Lead list (cards or table):
    - Per lead: name, phone, WhatsApp status badge, crafted message preview (truncated), action buttons
    - Actions: "📨 Send" (single) | "⏭ Skip" | "❌ No WA"
    - Sent leads: green badge, delivery status (sent → delivered → read)
  - Bulk send controls:
    - "📨 Send to All Pending" button (prominent)
    - Active send panel: progress bar, current lead, sent/total, estimated time, pause/stop
- Create `src/app/(dashboard)/settings/whatsapp/page.tsx`: WhatsApp connection settings (QR scan full page view)
- Verify: scan QR → connected → verify numbers → send single → bulk send → progress visible → pause/stop works

### Phase 5: Email Outreach

**Task 16 — Email Sending Backend (Resend)**

Build email sending infrastructure.

- Install `resend`
- Create `src/lib/email/resend.ts`: Resend API client wrapper
  - `sendEmail(apiKey, from, to, subject, htmlBody)`: send single email, return message ID
  - `verifyAccount(apiKey)`: send test email to verify API key works
- Create API routes:
  - `POST /api/email/accounts` — add email account (validate API key, encrypt, store)
  - `GET /api/email/accounts` — list user's accounts
  - `DELETE /api/email/accounts/[id]` — remove account
- Create email encryption utility: `src/lib/utils/crypto.ts` — AES-256 encrypt/decrypt for API keys stored in DB
- Add env var: `ENCRYPTION_KEY` (for encrypting stored API keys)
- Create webhook handler: `POST /api/webhooks/resend` — receives delivery, open, bounce events from Resend, updates `leads.email_outreach_status`
- Verify: add email account → verified → webhook receives test events

**Task 17 — Email Campaign Backend**

Build campaign creation and send execution.

- Create API routes:
  - `POST /api/email/campaigns` — create campaign (name, scrapeJobId, emailAccountId, subject, body, sendSpeed, dailyLimit)
  - `GET /api/email/campaigns` — list campaigns
  - `GET /api/email/campaigns/[id]` — detail + stats
  - `POST /api/email/campaigns/[id]/start` — enqueue background send job
  - `POST /api/email/campaigns/[id]/pause` — set pause flag in Redis
  - `POST /api/email/campaigns/[id]/stop` — stop and mark complete
  - `GET /api/email/campaigns/[id]/progress` — poll send progress
- Background job handler: `src/lib/email/campaign-handler.ts`
  - Fetches pending leads for the campaign's scrape job
  - For each lead: uses pre-crafted `email_subject` + `email_body` if available, otherwise uses campaign template with variable substitution
  - Sends via Resend with configured delay
  - Updates lead `email_outreach_status`, campaign sent/opened/replied/bounced counts
  - Respects daily limit, checks Redis pause/stop flags between sends
  - Embeds tracking pixel in HTML body for open tracking
- Verify: create campaign → start → emails sent with delays → stats update → pause/resume works

**Task 18 — Email Campaign UI**

Build the email outreach page.

- Create `src/app/(dashboard)/email/page.tsx`:
  - "New Campaign" button → creation modal/form
  - Campaign list with status badges (draft, sending, paused, completed)
  - Per campaign: name, recipients count, sent/opened/replied/bounced stats, actions (start/pause/stop)
- Create `src/app/(dashboard)/email/[campaignId]/page.tsx`:
  - Campaign detail view
  - Live stats: sent, delivered, opened (%), replied (%), bounced (%)
  - Progress bar during active send
  - Recipients table: lead name, email, status badge (sent/opened/replied/bounced), timestamp
  - Email preview panel: shows the personalized email as rendered
- Create `src/app/(dashboard)/settings/email/page.tsx`:
  - Connected email accounts list
  - "Add Account" form: API key input + verify button
  - Remove account option
- Verify: add email account → create campaign → start → live stats update → view per-recipient details

### Phase 6: Billing + Settings

**Task 19 — Stripe Integration**

Set up subscription billing.

- Install `stripe`
- Create `src/lib/billing/stripe.ts`:
  - `createCheckoutSession(userId, priceId)`: creates Stripe Checkout session, returns URL
  - `createPortalSession(customerId)`: creates Stripe Customer Portal session
  - `handleWebhook(event)`: processes Stripe events
- Create Stripe products and prices (in Stripe Dashboard or via API):
  - Starter: $29/mo
  - Growth: $79/mo
  - Agency: $199/mo
- Create API routes:
  - `POST /api/billing/checkout` — create checkout session for selected plan
  - `POST /api/billing/portal` — create customer portal link
  - `GET /api/billing/usage` — return current usage vs limits
  - `POST /api/webhooks/stripe` — webhook handler (verify signature):
    - `checkout.session.completed`: update `profiles.plan`, save `stripe_customer_id`, `stripe_subscription_id`
    - `invoice.paid`: reset usage counters (`leads_used_this_cycle`, etc. to 0), update `cycle_reset_at`
    - `customer.subscription.updated`: update plan if changed
    - `customer.subscription.deleted`: downgrade to free
- Add env vars: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- Verify: free user → click upgrade → Stripe checkout → payment → plan upgraded → limits increased → cycle resets usage

**Task 20 — Settings + Billing UI**

Build settings and billing pages.

- Create `src/app/(dashboard)/settings/page.tsx`:
  - Profile section: name, email (read-only)
  - Connected accounts summary: WhatsApp status, email accounts count
  - Link to billing page
- Create `src/app/(dashboard)/settings/billing/page.tsx`:
  - Current plan card with plan name, price, features
  - Usage meters (circular or bar progress) for: leads, AI credits, WA messages, email sends
  - Each meter shows: used / limit, visual fill, percentage
  - Cycle reset date
  - "Upgrade Plan" button → opens plan comparison modal/section
  - Plan comparison cards (Free / Starter / Growth / Agency) with feature checkmarks and "Select" buttons
  - "Manage Subscription" link → Stripe Customer Portal
- Create shared component: `src/components/ui/UsageMeter.tsx` — reusable circular/bar progress for usage display
- Verify: view billing → see current plan + usage → click upgrade → Stripe flow → plan changes → usage meters reflect new limits

### Phase 7: Dashboard + Polish

**Task 21 — Dashboard Overview Page**

Build the main dashboard with at-a-glance overview.

- Update `src/app/(dashboard)/dashboard/page.tsx`:
  - **Plan usage meters** (top row): 4 cards showing leads, AI credits, WA messages, email sends — each with circular progress + "X / Y used"
  - **Recent scrape jobs** (middle): last 5 jobs as cards with query, location, status badge, result count, date, "View" link
  - **Active campaigns** (middle): WhatsApp bulk send status + email campaign status (if any are active)
  - **Quick actions** (bottom): "New Scrape", "Connect WhatsApp", "New Email Campaign" — large icon buttons linking to respective pages
- All data fetched via: `GET /api/billing/usage`, `GET /api/scrape/jobs?limit=5`, `GET /api/email/campaigns?status=sending`, `GET /api/whatsapp/status`
- Verify: dashboard loads → usage accurate → recent jobs display → quick actions navigate correctly

**Task 22 — Lead Detail Actions (Unified Per-Lead Controls)**

Add per-lead action buttons across the app — Research, Craft, Send (WA), Send (Email).

- In the scraper results table AND in the AI studio table, add an "Actions" column with:
  - "🔍 Research" — opens research side panel (if not already researched, runs research; if researched, shows saved results)
  - "✨ Craft" — opens craft side panel with message generation
  - "📨 WA" — sends via WhatsApp (if connected and message crafted)
  - "📧 Email" — sends via email (if account connected and message crafted)
- Status badges per lead row:
  - Research: none / "Researched ✓"
  - Message: none / "Message Ready"
  - WA: none / "Sent ✅" / "Delivered ✓✓" / "Read 👀" / "Failed ❌" / "No WA"
  - Email: none / "Sent" / "Opened 👀" / "Replied 💬" / "Bounced ⚠️"
- Ensure these actions respect plan limits and check connected accounts
- Verify: per-lead actions work from scraper page → research → craft → send → status updates

**Task 23 — Free Tier Restrictions + Upgrade Prompts**

Enforce free tier limitations with clear upgrade CTAs.

- Free users:
  - CAN: scrape 50 leads/mo, use AI cleaning (10 credits), use AI crafting (10 credits), view wa.me manual links
  - CANNOT: bulk send WhatsApp, run email campaigns, connect WhatsApp account, connect email account
- When a free user attempts a blocked action:
  - Show a modal/banner: "Upgrade to Starter to unlock WhatsApp Bulk Send" with plan comparison and "Upgrade" button
  - Do NOT show the feature as completely hidden — show it grayed out with a lock icon so users know it exists
- Add `src/lib/billing/guards.ts`: utility function `requirePlan(userId, minimumPlan)` that returns boolean
- Apply guards to: WhatsApp connect, WhatsApp bulk send, email account add, email campaign create
- Verify: free user → see greyed features → click → upgrade modal → upgrade → features unlock

---

## Task Dependency Graph

```
Task 1 (Scaffolding)
  └── Task 2 (Database + RLS)
       └── Task 3 (Auth)
            └── Task 4 (Navigation)
                 ├── Task 5 (Scrape Backend) → Task 6 (Scrape UI) → Task 7 (Excel Export)
                 │
                 ├── Task 8 (AI Clean Backend) → Task 9 (AI Clean UI)
                 ├── Task 10 (AI Research Backend + UI)
                 ├── Task 11 (AI Craft Backend) → Task 12 (AI Craft UI)
                 │
                 ├── Task 13 (Baileys Worker) → Task 14 (WA API Routes) → Task 15 (WA UI)
                 │
                 ├── Task 16 (Email Backend) → Task 17 (Email Campaigns) → Task 18 (Email UI)
                 │
                 ├── Task 19 (Stripe) → Task 20 (Billing UI)
                 │
                 └── Task 21 (Dashboard) ← depends on most above routes existing
                      └── Task 22 (Lead Actions) ← depends on AI + outreach routes
                           └── Task 23 (Free Tier Guards) ← depends on billing
```

**Critical Path:** Task 1 → 2 → 3 → 4 → 5 → 6 (minimum viable scraping)

**Parallel tracks after Task 4:**
- Track A: Scraping (Tasks 5-7)
- Track B: AI Pipeline (Tasks 8-12)
- Track C: WhatsApp (Tasks 13-15)
- Track D: Email (Tasks 16-18)
- Track E: Billing (Tasks 19-20)

Tasks 21-23 are integration/polish tasks that run last.

---

## Risk Areas & Guidance

1. **Supabase RLS complexity:** RLS policies must be tested thoroughly. The `profiles` trigger (auto-create on auth signup) must work reliably. Test with two separate accounts from the start.

2. **Apify actor selection:** The specific Apify Google Maps actor to use should be `compass/crawler-google-places` (most popular, 250K+ users). Its output schema must be mapped carefully to the internal Lead schema. Test with real API calls early — don't mock.

3. **Claude JSON output reliability:** Claude sometimes returns invalid JSON or wraps output in markdown code blocks. The cleaner/crafter must: strip ```json fences, try-catch JSON.parse, retry once with a stricter prompt on failure. Never crash on bad AI output.

4. **Baileys worker deployment:** Railway must keep the worker process running 24/7 (not serverless). Use Railway's `Dockerfile` deployment with a long-running Node.js process. The worker needs persistent storage for session files or must store auth state in Supabase.

5. **Baileys multi-user sessions:** Each user gets their own Baileys socket instance. The worker must manage concurrent connections efficiently. Use a Map of userId → socket. Be mindful of memory — each socket uses ~50-100MB. Monitor and set limits.

6. **Stripe webhook idempotency:** Stripe may send the same webhook multiple times. All webhook handlers must be idempotent — check if the event was already processed before applying changes.

7. **Email open tracking accuracy:** Tracking pixel opens are approximate. Some email clients block images, some pre-fetch them. Don't present open rates as exact — label as "approximately X% opened".

8. **Rate limiting between services:** Apify, Claude, Firecrawl, and Resend all have rate limits. Implement retry-with-backoff in each API client. Don't let one user's heavy usage block another user's operations — use per-user queuing in Bull.

---

## Verification Checklist (Per Task)

After each task, verify:
- [ ] `npm run dev` starts without errors
- [ ] TypeScript compiles without errors (`npm run build`)
- [ ] No console errors in browser
- [ ] New features work as described in the task
- [ ] Existing features still work (no regressions)
- [ ] RLS policies prevent cross-user data access (test with two accounts after Task 3)
- [ ] Plan limits enforced where applicable (test with free account after Task 19)
- [ ] Mobile responsive (test at 375px width)
```