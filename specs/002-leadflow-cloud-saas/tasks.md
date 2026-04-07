# Tasks: LeadFlow AI Cloud SaaS Platform

**Input**: Design documents from `/specs/002-leadflow-cloud-saas/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: Not explicitly requested in the specification. Test tasks are omitted.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, dependencies, and basic file structure

- [ ] T001 Install SaaS dependencies: `@supabase/ssr`, `@supabase/supabase-js`, `apify-client`, `@anthropic-ai/sdk`, `firecrawl`, `resend`, `stripe`, `inngest`, `@whiskeysockets/baileys`, and dev dependencies (`@upstash/redis`) in package.json
- [ ] T002 Create `.env.example` with all required environment variables (Supabase, Apify, Anthropic, Firecrawl, Stripe, Inngest, Upstash Redis, Encryption key, Firebase) per quickstart.md in .env.example
- [ ] T003 [P] Create all TypeScript interfaces and database types in src/types/index.ts matching data-model.md entities (Profile, ScrapeJob, Lead, WaSession, EmailAccount, EmailCampaign, AiOperation, StripeEvent)
- [ ] T004 [P] Create shared TypeScript types and enums (plan tiers, job statuses, lead statuses, outreach statuses, operation types) in src/lib/types.ts
- [ ] T005 [P] Create project directory structure: src/app/(auth)/, src/app/(dashboard)/, src/app/api/scrape/, src/app/api/ai/, src/app/api/whatsapp/, src/app/api/email/, src/app/api/billing/, src/app/api/webhooks/, src/lib/supabase/, src/lib/scraping/, src/lib/ai/, src/lib/billing/, src/lib/email/, src/lib/whatsapp/, src/lib/inngest/, src/lib/utils/, src/components/nav/, worker/

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T006 Create Supabase browser client using `createBrowserClient` from `@supabase/ssr` in src/lib/supabase/client.ts
- [ ] T007 [P] Create Supabase server client using `createServerClient` with read-only cookies (`getAll`) in src/lib/supabase/server.ts
- [ ] T008 [P] Create Supabase middleware utility using `createServerClient` with read/write cookies (`getAll` + `setAll`) for token refresh in src/lib/supabase/middleware.ts
- [ ] T009 Create Next.js middleware for auth check and token refresh (redirect unauthenticated users to /login, skip public routes /, /login, /signup, /callback, /landing, /api/webhooks/*) in src/middleware.ts
- [ ] T010 Create SQL migration file with all tables (profiles, scrape_jobs, leads, wa_sessions, email_accounts, email_campaigns, ai_operations, stripe_events), RLS policies, triggers (handle_new_user), and indexes per data-model.md in supabase/migrations/001_initial_schema.sql
- [ ] T011 [P] Create AES-256 encryption/decryption utility for storing API keys securely using ENCRYPTION_KEY env var in src/lib/utils/crypto.ts
- [ ] T012 [P] Create plan definitions with limits (Free, Starter, Growth, Agency) for leads, AI credits, WA messages, email sends, and connected accounts per data-model.md plan limits table in src/lib/billing/plans.ts
- [ ] T013 [P] Create usage checking utility that reads profile usage counters and compares against plan limits in src/lib/billing/usage.ts
- [ ] T014 [P] Create plan requirement guard functions (checkLeadLimit, checkAiCreditLimit, checkWaMessageLimit, checkEmailSendLimit, checkAccountLimit) that return error responses when limits exceeded in src/lib/billing/guards.ts
- [ ] T015 [P] Create Inngest client setup with app name and event key configuration in src/lib/inngest/client.ts
- [ ] T016 Create Inngest API route handler (serves all Inngest functions) in src/app/api/inngest/route.ts
- [ ] T017 [P] Install and configure shadcn/ui base components (Button, Input, Card, Table, Badge, Dialog, Tabs, Progress, Select, Dropdown, Toast) in src/components/ui/

**Checkpoint**: Foundation ready — user story implementation can now begin

---

## Phase 3: User Story 1 — User Registration and Authentication (Priority: P1) 🎯 MVP

**Goal**: Users can register (email/password or Google OAuth), log in, access the dashboard, and have their data fully isolated via RLS.

**Independent Test**: Create an account, log in, view the dashboard, verify data isolation between two test accounts.

### Implementation for User Story 1

- [ ] T018 [P] [US1] Create signup page with email/password form and Google OAuth button in src/app/(auth)/signup/page.tsx
- [ ] T019 [P] [US1] Create login page with email/password form and Google OAuth button in src/app/(auth)/login/page.tsx
- [ ] T020 [US1] Create OAuth callback handler that exchanges auth code and redirects to /dashboard in src/app/(auth)/callback/route.ts
- [ ] T021 [US1] Create auth route group layout (minimal, no nav bar) in src/app/(auth)/layout.tsx
- [ ] T022 [US1] Update root layout to include Supabase provider and global styles in src/app/layout.tsx
- [ ] T023 [US1] Update root page to redirect authenticated users to /dashboard and unauthenticated to /landing in src/app/page.tsx

**Checkpoint**: User Story 1 — Users can register, log in, get redirected to dashboard, data isolation via RLS is active

---

## Phase 4: User Story 2 — Lead Scraping via API (Priority: P1) 🎯 MVP

**Goal**: Users enter a business type, location, and lead count. The system scrapes via Apify API and displays results in a data table with Excel export.

**Independent Test**: Submit a scrape request, wait for completion, view results in the table, filter/sort, download Excel export.

### Implementation for User Story 2

- [ ] T024 [P] [US2] Create Apify API client wrapper (start actor run, poll status, fetch dataset results) using `apify-client` SDK in src/lib/scraping/apify.ts
- [ ] T025 [P] [US2] Create Apify output → Lead schema field mapper (title→name, address→address, phone→phone, totalScore→rating, reviewsCount→reviewCount, categoryName→category, location.lat→latitude, location.lng→longitude, url→googleMapsUrl, placeId→placeId) in src/lib/scraping/field-mapper.ts
- [ ] T026 [US2] Create Inngest function for scraping orchestration: step 1 = start Apify run + save apify_run_id, step 2 = poll until complete, step 3 = fetch dataset + map fields + insert leads + update job status in src/lib/inngest/functions.ts
- [ ] T027 [US2] Create POST /api/scrape endpoint: validate input, check lead limit via guards, create scrape_job row, trigger Inngest scraping function, return jobId per contracts/api.md in src/app/api/scrape/route.ts
- [ ] T028 [US2] Create GET /api/scrape/[jobId] endpoint: return job status + leads for the authenticated user per contracts/api.md in src/app/api/scrape/[jobId]/route.ts
- [ ] T029 [US2] Create GET /api/scrape/jobs endpoint: list user's scrape jobs with pagination (page, limit) per contracts/api.md in src/app/api/scrape/jobs/route.ts
- [ ] T030 [US2] Adapt existing Excel export utility to work with Supabase Lead schema (fetch leads from Supabase, generate .xlsx with all scraped columns) in src/lib/utils/excel.ts
- [ ] T031 [US2] Create GET /api/scrape/export/[jobId] endpoint: generate and return Excel file with Content-Disposition header per contracts/api.md in src/app/api/scrape/export/[jobId]/route.ts
- [ ] T032 [US2] Create POST /api/webhooks/apify endpoint: verify shared secret, update scrape job status on Apify completion callback in src/app/api/webhooks/apify/route.ts
- [ ] T033 [US2] Create Scraper page with form (business type, location, lead count), job status polling, sortable/filterable data table, and Export to Excel button in src/app/(dashboard)/scraper/page.tsx

**Checkpoint**: User Story 2 — Users can scrape leads via Apify, view results in data table, export to Excel

---

## Phase 5: User Story 9 — Dashboard and Navigation (Priority: P2)

**Goal**: Authenticated users see a persistent navigation bar and dashboard overview with usage meters, recent jobs, and quick actions.

**Independent Test**: Log in and verify navigation links, dashboard widgets load, usage meters reflect actual data.

### Implementation for User Story 9

- [ ] T034 [P] [US9] Create sidebar/top navigation component with links to Scraper, AI Studio, WhatsApp, Email, Settings, and active plan badge in src/components/nav/sidebar.tsx
- [ ] T035 [P] [US9] Create usage meter component (visual progress bar showing used/limit for a resource) in src/components/nav/usage-meter.tsx
- [ ] T036 [US9] Create dashboard route group layout with persistent navigation sidebar and user menu in src/app/(dashboard)/layout.tsx
- [ ] T037 [US9] Create GET /api/billing/usage endpoint: return current plan, usage counters vs limits, cycle reset date, and connected account counts per contracts/api.md in src/app/api/billing/usage/route.ts
- [ ] T038 [US9] Create dashboard overview page with plan usage meters (leads, AI credits, WA messages, email sends), recent scrape jobs list, active campaigns, and quick action buttons (New Scrape, AI Studio, Connect WhatsApp) in src/app/(dashboard)/dashboard/page.tsx

**Checkpoint**: User Story 9 — Navigation and dashboard provide the shell for all features

---

## Phase 6: User Story 3 — AI Data Cleaning (Priority: P2)

**Goal**: Users run AI-powered cleaning on scraped leads with natural language prompts or quick action chips. Results show before/after diffs with accept/undo.

**Independent Test**: Scrape leads, run AI cleaning with a specific prompt, verify before/after changes in the data table.

### Implementation for User Story 3

- [ ] T039 [P] [US3] Create Claude API client wrapper with structured output support (JSON schema), model selection (Sonnet/Opus), token counting, and rate limit handling in src/lib/ai/claude.ts
- [ ] T040 [US3] Create lead cleaning logic: accept natural language prompt + leads batch, send to Claude Sonnet with structured output schema (action: keep/update/flag/remove per lead, changes object, reason), return structured results in src/lib/ai/cleaner.ts
- [ ] T041 [US3] Create Inngest function for AI cleaning: step through lead batches, call cleaner for each batch, update lead fields (clean_status, priority, phone_formatted, email_valid, is_duplicate, clean_changes), log AI operation, increment ai_credits_used_this_cycle in src/lib/inngest/functions.ts (add to existing file)
- [ ] T042 [US3] Create POST /api/ai/clean endpoint: validate input, check AI credit limit, trigger Inngest cleaning function, return operationId per contracts/api.md in src/app/api/ai/clean/route.ts
- [ ] T043 [US3] Create GET /api/ai/clean/[operationId] endpoint: return cleaning progress and results (removed, fixed, flagged, unchanged counts + per-lead changes) per contracts/api.md in src/app/api/ai/clean/[operationId]/route.ts
- [ ] T044 [US3] Create AI Studio page with tabs (Clean, Research, Craft). Implement Clean tab: job selector, natural language prompt input, quick action chips (Remove duplicates, Fix phone formats, Validate emails, Remove no-contact, Flag low-rated), before/after diff view with color-coded changes, Accept All / Undo All buttons in src/app/(dashboard)/ai-studio/page.tsx

**Checkpoint**: User Story 3 — Users can clean leads with AI using prompts or quick actions, review diffs, accept/undo

---

## Phase 7: User Story 4 — AI Lead Research (Priority: P2)

**Goal**: Users research individual leads. The system crawls websites and generates research briefs with summary, strengths, pain points, decision maker, and quality score.

**Independent Test**: Select a lead with a website, click Research, verify research card appears with all fields.

### Implementation for User Story 4

- [ ] T045 [P] [US4] Create Firecrawl client wrapper for website scraping and structured data extraction in src/lib/ai/firecrawl.ts
- [ ] T046 [US4] Create lead research logic: if website exists crawl via Firecrawl, combine with lead data, send to Claude Opus with structured output schema (summary, strengths[], painPoints[], decisionMaker, qualityScore 1-10), return research brief in src/lib/ai/researcher.ts
- [ ] T047 [US4] Create POST /api/ai/research endpoint: validate input, check AI credit limit, run research (Firecrawl + Claude), save results to lead fields (research_summary, research_strengths, research_pain_points, research_decision_maker, research_quality_score, research_completed_at), log AI operation, return research per contracts/api.md in src/app/api/ai/research/route.ts
- [ ] T048 [US4] Add Research tab to AI Studio page: lead selector (from scrape job), Research button per lead, research card display (summary, strengths, pain points, decision maker, quality score badge), show cached research if already completed in src/app/(dashboard)/ai-studio/page.tsx (update existing file)

**Checkpoint**: User Story 4 — Users can research leads and view detailed briefs with quality scores

---

## Phase 8: User Story 5 — AI Message Crafting (Priority: P2)

**Goal**: Users craft personalized outreach messages (WhatsApp, email, or both) for single leads or in bulk with unique per-lead messages.

**Independent Test**: Select a lead, craft a single message, then run bulk crafting and verify each lead gets a unique message.

### Implementation for User Story 5

- [ ] T049 [US5] Create message crafting logic: accept lead data + optional research + prompt + channel (whatsapp/email/both), send to Claude Sonnet, return crafted waMessage and/or emailSubject + emailBody referencing lead-specific details in src/lib/ai/crafter.ts
- [ ] T050 [US5] Create Inngest function for bulk message crafting: iterate leads in job, call crafter per lead with unique context, update lead fields (wa_message, email_subject, email_body, message_crafted_at), log AI operation in src/lib/inngest/functions.ts (add to existing file)
- [ ] T051 [US5] Create POST /api/ai/craft endpoint: validate input, check AI credit limit, craft single message, save to lead, return crafted messages per contracts/api.md in src/app/api/ai/craft/route.ts
- [ ] T052 [US5] Create POST /api/ai/craft-bulk endpoint: if previewOnly=true return 3 random lead previews without saving; otherwise trigger Inngest bulk craft function, return operationId per contracts/api.md in src/app/api/ai/craft-bulk/route.ts
- [ ] T053 [US5] Create GET /api/ai/craft-bulk/[operationId] endpoint: return bulk crafting progress (completed/total count) per contracts/api.md in src/app/api/ai/craft-bulk/[operationId]/route.ts
- [ ] T054 [US5] Add Craft tab to AI Studio page: single/bulk mode toggle, lead/job selector, prompt input, channel selection (WhatsApp/Email/Both), Preview 3 Samples button, Generate for All with progress bar, message editor for manual edits in src/app/(dashboard)/ai-studio/page.tsx (update existing file)

**Checkpoint**: User Story 5 — Users can craft single and bulk personalized messages for any channel

---

## Phase 9: User Story 6 — WhatsApp Outreach (Priority: P3)

**Goal**: Users connect WhatsApp via QR code, verify lead phone numbers, send single and bulk messages with safety controls (delays, daily limits, typing indicators).

**Independent Test**: Scan QR code, verify connection, check lead WhatsApp status, send single message, run small bulk send.

### Implementation for User Story 6

- [ ] T055 [P] [US6] Create Upstash Redis-based WhatsApp worker communication client (publish commands, subscribe to events like QR codes and progress) in src/lib/whatsapp/client.ts
- [ ] T056 [P] [US6] Create worker/ project: package.json with dependencies (@whiskeysockets/baileys, @upstash/redis, ioredis), tsconfig.json, and Dockerfile for Railway deployment in worker/package.json, worker/tsconfig.json, worker/Dockerfile
- [ ] T057 [US6] Create Baileys session manager: initialize socket, handle auth state persistence (encrypted in Supabase wa_sessions), QR code generation, connection status tracking, auto-reconnect in worker/session-manager.ts
- [ ] T058 [US6] Create message sender: send WhatsApp messages with random 30-90s delays, typing indicators (composing presence), delivery status tracking in worker/message-sender.ts
- [ ] T059 [US6] Create Redis queue handler: consume commands from Vercel (connect, disconnect, verify, send, bulk-send, pause, stop), dispatch to session manager and message sender, publish results back in worker/queue-handler.ts
- [ ] T060 [US6] Create worker entry point: initialize Redis subscriber, session manager, and queue handler in worker/index.ts
- [ ] T061 [US6] Create POST /api/whatsapp/connect endpoint: publish connect command to Redis, return sessionId and initial QR code per contracts/api.md in src/app/api/whatsapp/connect/route.ts
- [ ] T062 [P] [US6] Create GET /api/whatsapp/status endpoint: read wa_session status, phone number, daily send count from Supabase per contracts/api.md in src/app/api/whatsapp/status/route.ts
- [ ] T063 [P] [US6] Create GET /api/whatsapp/qr endpoint: fetch latest QR code from Redis per contracts/api.md in src/app/api/whatsapp/qr/route.ts
- [ ] T064 [P] [US6] Create POST /api/whatsapp/disconnect endpoint: publish disconnect command to Redis per contracts/api.md in src/app/api/whatsapp/disconnect/route.ts
- [ ] T065 [US6] Create POST /api/whatsapp/verify endpoint: publish verify command for scrape job phone numbers, return operationId per contracts/api.md in src/app/api/whatsapp/verify/route.ts
- [ ] T066 [US6] Create POST /api/whatsapp/send endpoint: check WA message limit, publish single send command to Redis per contracts/api.md in src/app/api/whatsapp/send/route.ts
- [ ] T067 [US6] Create POST /api/whatsapp/bulk-send endpoint: check WA message limit, publish bulk-send command with scrapeJobId per contracts/api.md in src/app/api/whatsapp/bulk-send/route.ts
- [ ] T068 [P] [US6] Create POST /api/whatsapp/bulk-send/pause and POST /api/whatsapp/bulk-send/stop endpoints per contracts/api.md in src/app/api/whatsapp/bulk-send/pause/route.ts and src/app/api/whatsapp/bulk-send/stop/route.ts
- [ ] T069 [P] [US6] Create GET /api/whatsapp/send-progress/[operationId] endpoint: read progress from Redis per contracts/api.md in src/app/api/whatsapp/send-progress/[operationId]/route.ts
- [ ] T070 [US6] Create WhatsApp outreach page: connection status, QR code scanner, phone verification trigger with results count, single send per lead, bulk send with progress panel (current lead, sent/total, ETA), pause/stop controls, daily limit warning at 80% in src/app/(dashboard)/whatsapp/page.tsx
- [ ] T071 [US6] Create WhatsApp settings page: connection management (connect/disconnect), session status, phone number display, daily limit configuration in src/app/(dashboard)/settings/whatsapp/page.tsx

**Checkpoint**: User Story 6 — Users can connect WhatsApp, verify numbers, send single and bulk messages with safety controls

---

## Phase 10: User Story 7 — Cold Email Outreach (Priority: P3)

**Goal**: Users connect email accounts (Resend API key), create campaigns targeting scrape job leads, send with configurable speed/limits, and track delivery analytics.

**Independent Test**: Connect email account, create a campaign, send test emails, verify delivery tracking.

### Implementation for User Story 7

- [ ] T072 [P] [US7] Create Resend API client wrapper (send email, verify API key via test email) in src/lib/email/resend.ts
- [ ] T073 [US7] Create campaign execution logic: iterate campaign leads, send emails via Resend at configured speed (30-120s intervals), respect daily limits, update lead email_outreach_status, increment counters in src/lib/email/campaign-handler.ts
- [ ] T074 [US7] Create Inngest function for email campaign sending: step through leads at configured send speed, call campaign handler per email, update campaign sent_count, handle pause/resume/stop in src/lib/inngest/functions.ts (add to existing file)
- [ ] T075 [US7] Create POST /api/email/accounts endpoint: encrypt API key via crypto utility, send test verification email, save account per contracts/api.md in src/app/api/email/accounts/route.ts
- [ ] T076 [P] [US7] Create GET /api/email/accounts endpoint: list user's email accounts (without decrypted keys) per contracts/api.md in src/app/api/email/accounts/route.ts (add GET handler to existing file)
- [ ] T077 [P] [US7] Create DELETE /api/email/accounts/[id] endpoint per contracts/api.md in src/app/api/email/accounts/[id]/route.ts
- [ ] T078 [US7] Create POST /api/email/campaigns endpoint: validate input, check email send limit, create campaign in draft status per contracts/api.md in src/app/api/email/campaigns/route.ts
- [ ] T079 [P] [US7] Create GET /api/email/campaigns endpoint: list user's campaigns with analytics per contracts/api.md in src/app/api/email/campaigns/route.ts (add GET handler to existing file)
- [ ] T080 [US7] Create GET /api/email/campaigns/[id] endpoint: return campaign details with full analytics per contracts/api.md in src/app/api/email/campaigns/[id]/route.ts
- [ ] T081 [US7] Create POST /api/email/campaigns/[id]/start endpoint: trigger Inngest campaign function, update status to sending per contracts/api.md in src/app/api/email/campaigns/[id]/start/route.ts
- [ ] T082 [P] [US7] Create POST /api/email/campaigns/[id]/pause and POST /api/email/campaigns/[id]/stop endpoints per contracts/api.md in src/app/api/email/campaigns/[id]/pause/route.ts and src/app/api/email/campaigns/[id]/stop/route.ts
- [ ] T083 [P] [US7] Create GET /api/email/campaigns/[id]/progress endpoint per contracts/api.md in src/app/api/email/campaigns/[id]/progress/route.ts
- [ ] T084 [US7] Create POST /api/webhooks/resend endpoint: verify svix-signature header, process email events (sent, delivered, opened, replied, bounced), update lead email_outreach_status and campaign analytics counters in src/app/api/webhooks/resend/route.ts
- [ ] T085 [US7] Create email campaign list page: list campaigns with status badges and analytics summaries, create new campaign button in src/app/(dashboard)/email/page.tsx
- [ ] T086 [US7] Create email campaign detail page: campaign config, live analytics dashboard (sent, delivered, opened, replied, bounced), lead-level status table, start/pause/stop controls in src/app/(dashboard)/email/[campaignId]/page.tsx
- [ ] T087 [US7] Create email settings page: add/remove email accounts, verification status, API key management in src/app/(dashboard)/settings/email/page.tsx

**Checkpoint**: User Story 7 — Users can connect email, create campaigns, send with tracking, view analytics

---

## Phase 11: User Story 8 — Subscription Billing and Plan Management (Priority: P3)

**Goal**: Users upgrade from free to paid plans via Stripe Checkout. Plan limits are enforced across all features. Usage resets each billing cycle.

**Independent Test**: Upgrade plan via checkout, verify increased limits, use resources up to limit, verify enforcement.

### Implementation for User Story 8

- [ ] T088 [P] [US8] Create Stripe client wrapper with SDK initialization in src/lib/billing/stripe.ts
- [ ] T089 [US8] Create POST /api/billing/checkout endpoint: create Stripe Checkout session with mode=subscription, priceId, and success/cancel URLs per contracts/api.md in src/app/api/billing/checkout/route.ts
- [ ] T090 [US8] Create POST /api/billing/portal endpoint: create Stripe Customer Portal session for subscription management per contracts/api.md in src/app/api/billing/portal/route.ts
- [ ] T091 [US8] Create POST /api/webhooks/stripe endpoint: verify stripe-signature header, process events (checkout.session.completed → link Stripe customer + upgrade plan, invoice.payment_succeeded → reset usage counters, customer.subscription.updated → update plan, customer.subscription.deleted → downgrade to free), deduplicate via stripe_events table per contracts/api.md in src/app/api/webhooks/stripe/route.ts
- [ ] T092 [US8] Create billing settings page: current plan display, usage meters for all resources, cycle reset date, upgrade buttons with plan comparison, Manage Subscription button (Stripe Portal) in src/app/(dashboard)/settings/billing/page.tsx
- [ ] T093 [US8] Create settings overview page with links to billing, WhatsApp, email, and profile settings in src/app/(dashboard)/settings/page.tsx

**Checkpoint**: User Story 8 — Users can upgrade, downgrade, view usage, and limits are enforced

---

## Phase 12: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [ ] T094 [P] Add loading states, skeleton screens, and error boundaries to all dashboard pages in src/app/(dashboard)/
- [ ] T095 [P] Add toast notifications for success/error feedback across all API interactions using shadcn Toast in src/components/ui/
- [ ] T096 Implement free-tier restrictions: hide bulk WhatsApp send and email campaigns for free users, show wa.me manual links instead, display upgrade prompts per FR-030 across all relevant pages
- [ ] T097 [P] Add responsive design (mobile-friendly layouts) to all dashboard pages and navigation in src/app/(dashboard)/ and src/components/nav/
- [ ] T098 Verify and fix all RLS policies by testing data isolation between two test accounts across all tables
- [ ] T099 Run quickstart.md verification checklist to confirm end-to-end setup works

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **US1 Auth (Phase 3)**: Depends on Foundational — SHOULD complete before other stories (auth is required)
- **US2 Scraping (Phase 4)**: Depends on US1 (needs authenticated users)
- **US9 Dashboard (Phase 5)**: Depends on US1 (needs auth + layout)
- **US3 AI Cleaning (Phase 6)**: Depends on US2 (needs scraped leads to clean)
- **US4 AI Research (Phase 7)**: Depends on US2 (needs leads to research); shares claude.ts from US3
- **US5 AI Crafting (Phase 8)**: Depends on US2 (needs leads); benefits from US3/US4 data but not required
- **US6 WhatsApp (Phase 9)**: Depends on US2 (needs leads with phones); benefits from US5 crafted messages
- **US7 Email (Phase 10)**: Depends on US2 (needs leads); benefits from US5 crafted messages
- **US8 Billing (Phase 11)**: Depends on US1 (needs profiles); guards already created in Foundational
- **Polish (Phase 12)**: Depends on all desired user stories being complete

### User Story Dependencies

- **US1 (P1)**: Can start after Foundational — No dependencies on other stories
- **US2 (P1)**: Requires US1 for authenticated API access — No other story dependencies
- **US9 (P2)**: Requires US1 for auth layout — Can integrate dashboard data incrementally
- **US3 (P2)**: Requires US2 for lead data — Introduces shared claude.ts used by US4/US5
- **US4 (P2)**: Requires US2 for leads + shares claude.ts from US3 — Independent research feature
- **US5 (P2)**: Requires US2 for leads + shares claude.ts from US3 — Independent crafting feature
- **US6 (P3)**: Requires US2 for leads — Independent WhatsApp feature (separate worker)
- **US7 (P3)**: Requires US2 for leads — Independent email feature
- **US8 (P3)**: Requires US1 for profiles — Guards already in Foundational phase

### Within Each User Story

- Lib/utility modules before API routes
- API routes before UI pages
- Core implementation before integration with other stories

### Parallel Opportunities

- T003, T004, T005 can all run in parallel (different files)
- T006-T008 Supabase clients can run in parallel
- T011-T017 foundational utilities can all run in parallel
- T018, T019 auth pages can run in parallel
- T024, T025 scraping utilities can run in parallel
- T034, T035 nav components can run in parallel
- T039 (claude.ts) + T045 (firecrawl.ts) can run in parallel
- US4 and US5 can run in parallel after US3 delivers claude.ts
- US6, US7, US8 can all run in parallel once their prerequisites are met
- T055, T056 WhatsApp client + worker setup can run in parallel
- T094, T095, T097 polish tasks can all run in parallel

---

## Parallel Example: User Story 2

```bash
# Launch utility modules in parallel:
Task: T024 "Create Apify API client wrapper in src/lib/scraping/apify.ts"
Task: T025 "Create Apify output → Lead schema field mapper in src/lib/scraping/field-mapper.ts"

# Then sequentially:
Task: T026 "Inngest scraping function (depends on T024, T025)"
Task: T027 "POST /api/scrape endpoint (depends on T026)"
Task: T028 "GET /api/scrape/[jobId] endpoint"
Task: T029 "GET /api/scrape/jobs endpoint"

# Excel export in parallel with API routes:
Task: T030 "Adapt Excel export utility"
Task: T031 "GET /api/scrape/export/[jobId] endpoint (depends on T030)"

# UI last:
Task: T033 "Scraper page UI (depends on all API routes)"
```

---

## Parallel Example: User Story 6 (WhatsApp)

```bash
# Launch in parallel:
Task: T055 "Redis-based WhatsApp worker communication client"
Task: T056 "Worker project setup (package.json, tsconfig, Dockerfile)"

# Then worker internals sequentially:
Task: T057 "Baileys session manager (depends on T056)"
Task: T058 "Message sender (depends on T057)"
Task: T059 "Redis queue handler (depends on T057, T058)"
Task: T060 "Worker entry point (depends on T059)"

# API routes (can parallel after T055):
Task: T061 "POST /api/whatsapp/connect"
Task: T062 "GET /api/whatsapp/status" (parallel)
Task: T063 "GET /api/whatsapp/qr" (parallel)
Task: T064 "POST /api/whatsapp/disconnect" (parallel)

# UI last:
Task: T070 "WhatsApp outreach page"
Task: T071 "WhatsApp settings page" (parallel with T070)
```

---

## Implementation Strategy

### MVP First (User Stories 1 + 2)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1 (Auth)
4. Complete Phase 4: User Story 2 (Scraping)
5. **STOP and VALIDATE**: Users can register, scrape leads, view in table, export to Excel
6. Deploy/demo if ready

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. US1 (Auth) + US2 (Scraping) → Core MVP deployed
3. US9 (Dashboard) → Navigation shell in place
4. US3 (AI Cleaning) → First AI feature live
5. US4 (Research) + US5 (Crafting) → Full AI pipeline (can parallel)
6. US6 (WhatsApp) + US7 (Email) + US8 (Billing) → Full SaaS (can parallel)
7. Polish → Production-ready

### Parallel Team Strategy

With multiple developers after Foundational is complete:

- **Developer A**: US1 → US2 → US3 (core data pipeline)
- **Developer B**: US9 → US5 → US7 (dashboard + crafting + email)
- **Developer C**: US6 (WhatsApp worker — independent subsystem)
- **Developer D**: US4 → US8 (research + billing)

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- The Baileys worker (US6) is the most complex subsystem — consider implementing it last
- Free-tier restrictions (T096) enforce FR-030 across WhatsApp and email features
- All API routes use Supabase session cookies — no explicit auth headers needed
- Inngest functions accumulate in src/lib/inngest/functions.ts — keep them organized by feature
