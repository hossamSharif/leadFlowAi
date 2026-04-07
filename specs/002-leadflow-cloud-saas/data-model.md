# Data Model: LeadFlow AI Cloud SaaS Platform

**Branch**: `002-leadflow-cloud-saas` | **Date**: 2026-04-05

---

## Database: PostgreSQL via Supabase

All tables use Row Level Security (RLS). All user-scoped tables have `user_id uuid references auth.users not null` with RLS policies enforcing `(select auth.uid()) = user_id`.

---

## Entity Relationship Diagram

```
auth.users (Supabase managed)
    │
    ├──1:1──► profiles
    │              │
    │              ├──1:N──► scrape_jobs ──1:N──► leads
    │              │                                 │
    │              │                                 ├── AI fields (clean_status, priority, research, crafted messages)
    │              │                                 ├── WA outreach fields
    │              │                                 └── Email outreach fields
    │              │
    │              ├──1:N──► wa_sessions
    │              ├──1:N──► email_accounts
    │              ├──1:N──► email_campaigns ──► targets leads from a scrape_job
    │              └──1:N──► ai_operations (log)
    │
    └── (trigger) ──► auto-create profiles row on signup
```

---

## Table: `profiles`

Extends `auth.users` with app-specific data. Created automatically via trigger on signup.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK, FK → `auth.users(id)` ON DELETE CASCADE | Same as auth user ID |
| `full_name` | `text` | | Display name |
| `avatar_url` | `text` | | Profile image URL |
| `plan` | `text` | NOT NULL DEFAULT `'free'`, CHECK IN (`'free'`, `'starter'`, `'growth'`, `'agency'`) | Current subscription tier |
| `stripe_customer_id` | `text` | UNIQUE | Stripe customer ID |
| `stripe_subscription_id` | `text` | UNIQUE | Stripe subscription ID |
| `subscription_status` | `text` | DEFAULT `'active'` | `active`, `trialing`, `past_due`, `canceled` |
| `current_period_end` | `timestamptz` | | Billing cycle end date |
| `leads_used_this_cycle` | `integer` | NOT NULL DEFAULT 0 | Leads scraped in current cycle |
| `ai_credits_used_this_cycle` | `integer` | NOT NULL DEFAULT 0 | AI operations in current cycle |
| `wa_messages_used_this_cycle` | `integer` | NOT NULL DEFAULT 0 | WhatsApp messages sent in current cycle |
| `email_sends_used_this_cycle` | `integer` | NOT NULL DEFAULT 0 | Emails sent in current cycle |
| `cycle_reset_at` | `timestamptz` | | When usage counters were last reset |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | |
| `updated_at` | `timestamptz` | NOT NULL DEFAULT `now()` | |

**RLS**: Users can SELECT and UPDATE their own row only.

**Trigger**: `handle_new_user()` — on `auth.users` INSERT, creates profile with `plan = 'free'` and zero counters.

---

## Table: `scrape_jobs`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK DEFAULT `gen_random_uuid()` | |
| `user_id` | `uuid` | NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE | Owner |
| `query` | `text` | NOT NULL | Business type search term |
| `location` | `text` | NOT NULL | Location search term |
| `max_leads` | `integer` | NOT NULL DEFAULT 50, CHECK 5–500 | Requested lead count |
| `status` | `text` | NOT NULL DEFAULT `'pending'`, CHECK IN (`'pending'`, `'scraping'`, `'completed'`, `'failed'`) | Job lifecycle |
| `total_results` | `integer` | NOT NULL DEFAULT 0 | Actual leads found |
| `progress` | `integer` | NOT NULL DEFAULT 0, CHECK 0–100 | Percentage complete |
| `progress_status` | `text` | DEFAULT `''` | Human-readable status message |
| `error_message` | `text` | | Error details if failed |
| `apify_run_id` | `text` | | Apify actor run ID for polling |
| `apify_dataset_id` | `text` | | Apify dataset ID for fetching results |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | |
| `completed_at` | `timestamptz` | | |

**RLS**: Users can SELECT, INSERT, UPDATE their own jobs.

---

## Table: `leads`

Core entity — a single business contact from a scrape job. Contains raw data, AI-enriched fields, and outreach status.

| Column | Type | Constraints | Description |
|---|---|---|---|
| **Identity** | | | |
| `id` | `uuid` | PK DEFAULT `gen_random_uuid()` | |
| `user_id` | `uuid` | NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE | Owner |
| `scrape_job_id` | `uuid` | NOT NULL, FK → `scrape_jobs(id)` ON DELETE CASCADE | Source job |
| **Raw Scraped Data** | | | |
| `name` | `text` | | Business name |
| `address` | `text` | | Full address |
| `phone` | `text` | | Phone number (as scraped) |
| `website` | `text` | | Website URL |
| `email` | `text` | | Email address (from enrichment) |
| `rating` | `real` | | Star rating (e.g., 4.5) |
| `review_count` | `integer` | | Number of reviews |
| `category` | `text` | | Primary business category |
| `latitude` | `double precision` | | GPS latitude |
| `longitude` | `double precision` | | GPS longitude |
| `google_maps_url` | `text` | | Google Maps URL |
| `place_id` | `text` | | Google Maps place ID |
| `opening_hours` | `jsonb` | | Opening hours |
| **AI Cleaning Fields** | | | |
| `clean_status` | `text` | DEFAULT `'raw'`, CHECK IN (`'raw'`, `'cleaned'`, `'flagged'`, `'removed'`) | AI cleaning status |
| `priority` | `text` | DEFAULT `'standard'`, CHECK IN (`'high'`, `'standard'`, `'low'`) | AI-assigned priority |
| `phone_formatted` | `text` | | AI-formatted phone (international) |
| `email_valid` | `boolean` | | AI email validation result |
| `is_duplicate` | `boolean` | DEFAULT false | AI duplicate detection |
| `clean_changes` | `jsonb` | | JSON diff of cleaning changes |
| **AI Research Fields** | | | |
| `research_summary` | `text` | | Business summary from research |
| `research_strengths` | `text[]` | | Array of strengths |
| `research_pain_points` | `text[]` | | Array of pain points |
| `research_decision_maker` | `text` | | Potential decision maker |
| `research_quality_score` | `integer` | CHECK 1–10 | Lead quality score |
| `research_completed_at` | `timestamptz` | | When research was done |
| **Crafted Messages** | | | |
| `wa_message` | `text` | | Crafted WhatsApp message |
| `email_subject` | `text` | | Crafted email subject |
| `email_body` | `text` | | Crafted email body (HTML) |
| `message_crafted_at` | `timestamptz` | | When messages were crafted |
| **WhatsApp Outreach** | | | |
| `has_whatsapp` | `boolean` | | NULL = unknown, true/false |
| `wa_outreach_status` | `text` | DEFAULT `'pending'`, CHECK IN (`'pending'`, `'sent'`, `'delivered'`, `'read'`, `'failed'`, `'skipped'`, `'no_wa'`) | |
| `wa_sent_at` | `timestamptz` | | |
| **Email Outreach** | | | |
| `email_outreach_status` | `text` | DEFAULT `'pending'`, CHECK IN (`'pending'`, `'sent'`, `'delivered'`, `'opened'`, `'replied'`, `'bounced'`, `'failed'`, `'skipped'`) | |
| `email_sent_at` | `timestamptz` | | |
| `email_campaign_id` | `uuid` | FK → `email_campaigns(id)` ON DELETE SET NULL | Campaign that sent the email |
| **Timestamps** | | | |
| `scraped_at` | `timestamptz` | NOT NULL DEFAULT `now()` | |

**RLS**: Users can SELECT, INSERT, UPDATE, DELETE their own leads.

**Indexes**:
- `idx_leads_user_id` ON `leads(user_id)`
- `idx_leads_scrape_job_id` ON `leads(scrape_job_id)`
- `idx_leads_wa_status` ON `leads(wa_outreach_status)` WHERE `wa_outreach_status != 'pending'`
- `idx_leads_email_status` ON `leads(email_outreach_status)` WHERE `email_outreach_status != 'pending'`
- `idx_leads_clean_status` ON `leads(clean_status)`

---

## Table: `wa_sessions`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK DEFAULT `gen_random_uuid()` | |
| `user_id` | `uuid` | NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE | Owner |
| `phone_number` | `text` | | Connected phone number |
| `status` | `text` | NOT NULL DEFAULT `'disconnected'`, CHECK IN (`'disconnected'`, `'connecting'`, `'connected'`, `'qr_ready'`) | |
| `auth_state` | `jsonb` | | Baileys auth state (encrypted) |
| `daily_send_count` | `integer` | NOT NULL DEFAULT 0 | Today's send count |
| `daily_send_date` | `date` | | Date of current count |
| `last_active_at` | `timestamptz` | | |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | |

**RLS**: Users can SELECT, INSERT, UPDATE, DELETE their own sessions.

---

## Table: `email_accounts`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK DEFAULT `gen_random_uuid()` | |
| `user_id` | `uuid` | NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE | Owner |
| `name` | `text` | NOT NULL | Display name for the account |
| `from_email` | `text` | NOT NULL | Sender email address |
| `api_key_encrypted` | `text` | NOT NULL | AES-256 encrypted Resend API key |
| `verified` | `boolean` | NOT NULL DEFAULT false | Has been verified via test email |
| `daily_send_count` | `integer` | NOT NULL DEFAULT 0 | |
| `daily_send_date` | `date` | | |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | |

**RLS**: Users can SELECT, INSERT, UPDATE, DELETE their own accounts.

---

## Table: `email_campaigns`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK DEFAULT `gen_random_uuid()` | |
| `user_id` | `uuid` | NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE | Owner |
| `email_account_id` | `uuid` | NOT NULL, FK → `email_accounts(id)` | Sending account |
| `scrape_job_id` | `uuid` | NOT NULL, FK → `scrape_jobs(id)` | Target leads |
| `name` | `text` | NOT NULL | Campaign name |
| `subject_template` | `text` | | Default subject (if no AI-crafted) |
| `body_template` | `text` | | Default body HTML (if no AI-crafted) |
| `status` | `text` | NOT NULL DEFAULT `'draft'`, CHECK IN (`'draft'`, `'sending'`, `'paused'`, `'completed'`) | |
| `send_speed` | `integer` | NOT NULL DEFAULT 60, CHECK 30–120 | Seconds between emails |
| `daily_limit` | `integer` | NOT NULL DEFAULT 50 | Max emails per day |
| `total_recipients` | `integer` | NOT NULL DEFAULT 0 | |
| `sent_count` | `integer` | NOT NULL DEFAULT 0 | |
| `delivered_count` | `integer` | NOT NULL DEFAULT 0 | |
| `opened_count` | `integer` | NOT NULL DEFAULT 0 | |
| `replied_count` | `integer` | NOT NULL DEFAULT 0 | |
| `bounced_count` | `integer` | NOT NULL DEFAULT 0 | |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | |
| `started_at` | `timestamptz` | | |
| `completed_at` | `timestamptz` | | |

**RLS**: Users can SELECT, INSERT, UPDATE their own campaigns.

---

## Table: `ai_operations`

Audit log for AI usage tracking and billing.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK DEFAULT `gen_random_uuid()` | |
| `user_id` | `uuid` | NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE | |
| `operation_type` | `text` | NOT NULL, CHECK IN (`'clean'`, `'research'`, `'craft_single'`, `'craft_bulk'`) | |
| `model` | `text` | NOT NULL | e.g., `claude-sonnet-4-6` |
| `input_tokens` | `integer` | NOT NULL DEFAULT 0 | |
| `output_tokens` | `integer` | NOT NULL DEFAULT 0 | |
| `leads_processed` | `integer` | NOT NULL DEFAULT 0 | |
| `scrape_job_id` | `uuid` | FK → `scrape_jobs(id)` | Related job if applicable |
| `lead_id` | `uuid` | FK → `leads(id)` | Related lead if single operation |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` | |

**RLS**: Users can SELECT, INSERT their own operations.

---

## Table: `stripe_events` (Idempotency)

| Column | Type | Constraints | Description |
|---|---|---|---|
| `event_id` | `text` | PK | Stripe event ID |
| `event_type` | `text` | NOT NULL | e.g., `checkout.session.completed` |
| `processed_at` | `timestamptz` | NOT NULL DEFAULT `now()` | |

**RLS**: None — only accessed by service role via webhooks.

---

## State Transitions

### Scrape Job Status
```
pending → scraping → completed
                   → failed
```

### Lead Clean Status
```
raw → cleaned
    → flagged
    → removed
```

### WhatsApp Outreach Status
```
pending → sent → delivered → read
       → failed
       → skipped
       → no_wa
```

### Email Outreach Status
```
pending → sent → delivered → opened → replied
                           → bounced
       → failed
       → skipped
```

### Email Campaign Status
```
draft → sending → paused → sending (resume)
                → completed
```

### WhatsApp Session Status
```
disconnected → connecting → qr_ready → connected → disconnected
```

---

## Plan Limits

| Resource | Free | Starter ($29) | Growth ($79) | Agency ($199) |
|---|---|---|---|---|
| Leads/month | 50 | 500 | 2,000 | 10,000 |
| AI credits/month | 10 | 100 | 500 | 2,000 |
| WA messages/month | 0 | 200 | 1,000 | 5,000 |
| Email sends/month | 0 | 500 | 2,000 | 10,000 |
| WA accounts | 0 | 1 | 3 | 10 |
| Email accounts | 0 | 1 | 3 | 10 |

---

## Validation Rules

1. **scrape_jobs.max_leads**: 5–500, integer
2. **leads.rating**: 0.0–5.0
3. **leads.review_count**: >= 0
4. **leads.research_quality_score**: 1–10
5. **email_campaigns.send_speed**: 30–120 seconds
6. **email_campaigns.daily_limit**: 1–500
7. **profiles.plan**: Must be one of `free`, `starter`, `growth`, `agency`
8. **All user_id columns**: Must match `auth.uid()` via RLS
9. **Email API keys**: Must be AES-256 encrypted before storage
10. **wa_sessions.auth_state**: Must be encrypted JSONB
