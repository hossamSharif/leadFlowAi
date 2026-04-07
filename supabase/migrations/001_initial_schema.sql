-- =============================================================================
-- LeadFlow AI Cloud SaaS — Initial Schema Migration
-- =============================================================================
-- Database: PostgreSQL via Supabase
-- Branch: 002-leadflow-cloud-saas
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                          uuid        primary key references auth.users(id) on delete cascade,
  full_name                   text,
  avatar_url                  text,
  plan                        text        not null default 'free'
                                          check (plan in ('free', 'starter', 'growth', 'agency')),
  stripe_customer_id          text        unique,
  stripe_subscription_id      text        unique,
  subscription_status         text        default 'active',
  current_period_end          timestamptz,
  leads_used_this_cycle       integer     not null default 0,
  ai_credits_used_this_cycle  integer     not null default 0,
  wa_messages_used_this_cycle integer     not null default 0,
  email_sends_used_this_cycle integer     not null default 0,
  cycle_reset_at              timestamptz,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. scrape_jobs
-- ---------------------------------------------------------------------------
create table public.scrape_jobs (
  id                uuid        primary key default gen_random_uuid(),
  user_id           uuid        not null references auth.users(id) on delete cascade,
  query             text        not null,
  location          text        not null,
  max_leads         integer     not null default 50
                                check (max_leads >= 5 and max_leads <= 500),
  status            text        not null default 'pending'
                                check (status in ('pending', 'scraping', 'completed', 'failed')),
  total_results     integer     not null default 0,
  progress          integer     not null default 0
                                check (progress >= 0 and progress <= 100),
  progress_status   text        default '',
  error_message     text,
  apify_run_id      text,
  apify_dataset_id  text,
  created_at        timestamptz not null default now(),
  completed_at      timestamptz
);

-- ---------------------------------------------------------------------------
-- 3. wa_sessions
-- ---------------------------------------------------------------------------
create table public.wa_sessions (
  id               uuid        primary key default gen_random_uuid(),
  user_id          uuid        not null references auth.users(id) on delete cascade,
  phone_number     text,
  status           text        not null default 'disconnected'
                               check (status in ('disconnected', 'connecting', 'connected', 'qr_ready')),
  auth_state       jsonb,
  daily_send_count integer     not null default 0,
  daily_send_date  date,
  last_active_at   timestamptz,
  created_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. email_accounts
-- ---------------------------------------------------------------------------
create table public.email_accounts (
  id                uuid        primary key default gen_random_uuid(),
  user_id           uuid        not null references auth.users(id) on delete cascade,
  name              text        not null,
  from_email        text        not null,
  api_key_encrypted text        not null,
  verified          boolean     not null default false,
  daily_send_count  integer     not null default 0,
  daily_send_date   date,
  created_at        timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. email_campaigns (must precede leads due to FK)
-- ---------------------------------------------------------------------------
create table public.email_campaigns (
  id                uuid        primary key default gen_random_uuid(),
  user_id           uuid        not null references auth.users(id) on delete cascade,
  email_account_id  uuid        not null references public.email_accounts(id),
  scrape_job_id     uuid        not null references public.scrape_jobs(id),
  name              text        not null,
  subject_template  text,
  body_template     text,
  status            text        not null default 'draft'
                                check (status in ('draft', 'sending', 'paused', 'completed')),
  send_speed        integer     not null default 60
                                check (send_speed >= 30 and send_speed <= 120),
  daily_limit       integer     not null default 50,
  total_recipients  integer     not null default 0,
  sent_count        integer     not null default 0,
  delivered_count   integer     not null default 0,
  opened_count      integer     not null default 0,
  replied_count     integer     not null default 0,
  bounced_count     integer     not null default 0,
  created_at        timestamptz not null default now(),
  started_at        timestamptz,
  completed_at      timestamptz
);

-- ---------------------------------------------------------------------------
-- 6. leads
-- ---------------------------------------------------------------------------
create table public.leads (
  id                       uuid             primary key default gen_random_uuid(),
  user_id                  uuid             not null references auth.users(id) on delete cascade,
  scrape_job_id            uuid             not null references public.scrape_jobs(id) on delete cascade,

  -- Raw scraped data
  name                     text,
  address                  text,
  phone                    text,
  website                  text,
  email                    text,
  rating                   real,
  review_count             integer,
  category                 text,
  latitude                 double precision,
  longitude                double precision,
  google_maps_url          text,
  place_id                 text,
  opening_hours            jsonb,

  -- AI cleaning fields
  clean_status             text             default 'raw'
                                            check (clean_status in ('raw', 'cleaned', 'flagged', 'removed')),
  priority                 text             default 'standard'
                                            check (priority in ('high', 'standard', 'low')),
  phone_formatted          text,
  email_valid              boolean,
  is_duplicate             boolean          default false,
  clean_changes            jsonb,

  -- AI research fields
  research_summary         text,
  research_strengths       text[],
  research_pain_points     text[],
  research_decision_maker  text,
  research_quality_score   integer          check (research_quality_score >= 1 and research_quality_score <= 10),
  research_completed_at    timestamptz,

  -- Crafted messages
  wa_message               text,
  email_subject            text,
  email_body               text,
  message_crafted_at       timestamptz,

  -- WhatsApp outreach
  has_whatsapp             boolean,
  wa_outreach_status       text             default 'pending'
                                            check (wa_outreach_status in ('pending', 'sent', 'delivered', 'read', 'failed', 'skipped', 'no_wa')),
  wa_sent_at               timestamptz,

  -- Email outreach
  email_outreach_status    text             default 'pending'
                                            check (email_outreach_status in ('pending', 'sent', 'delivered', 'opened', 'replied', 'bounced', 'failed', 'skipped')),
  email_sent_at            timestamptz,
  email_campaign_id        uuid             references public.email_campaigns(id) on delete set null,

  -- Timestamps
  scraped_at               timestamptz      not null default now()
);

-- ---------------------------------------------------------------------------
-- 7. ai_operations
-- ---------------------------------------------------------------------------
create table public.ai_operations (
  id               uuid        primary key default gen_random_uuid(),
  user_id          uuid        not null references auth.users(id) on delete cascade,
  operation_type   text        not null
                               check (operation_type in ('clean', 'research', 'craft_single', 'craft_bulk')),
  model            text        not null,
  input_tokens     integer     not null default 0,
  output_tokens    integer     not null default 0,
  leads_processed  integer     not null default 0,
  scrape_job_id    uuid        references public.scrape_jobs(id),
  lead_id          uuid        references public.leads(id),
  created_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 8. stripe_events (idempotency table — no RLS)
-- ---------------------------------------------------------------------------
create table public.stripe_events (
  event_id     text        primary key,
  event_type   text        not null,
  processed_at timestamptz not null default now()
);

-- =============================================================================
-- Row Level Security
-- =============================================================================

-- profiles — use id (which IS the user id)
alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update using ((select auth.uid()) = id);

-- scrape_jobs
alter table public.scrape_jobs enable row level security;

create policy "scrape_jobs_select_own" on public.scrape_jobs
  for select using ((select auth.uid()) = user_id);

create policy "scrape_jobs_insert_own" on public.scrape_jobs
  for insert with check ((select auth.uid()) = user_id);

create policy "scrape_jobs_update_own" on public.scrape_jobs
  for update using ((select auth.uid()) = user_id);

-- leads
alter table public.leads enable row level security;

create policy "leads_select_own" on public.leads
  for select using ((select auth.uid()) = user_id);

create policy "leads_insert_own" on public.leads
  for insert with check ((select auth.uid()) = user_id);

create policy "leads_update_own" on public.leads
  for update using ((select auth.uid()) = user_id);

create policy "leads_delete_own" on public.leads
  for delete using ((select auth.uid()) = user_id);

-- wa_sessions
alter table public.wa_sessions enable row level security;

create policy "wa_sessions_select_own" on public.wa_sessions
  for select using ((select auth.uid()) = user_id);

create policy "wa_sessions_insert_own" on public.wa_sessions
  for insert with check ((select auth.uid()) = user_id);

create policy "wa_sessions_update_own" on public.wa_sessions
  for update using ((select auth.uid()) = user_id);

create policy "wa_sessions_delete_own" on public.wa_sessions
  for delete using ((select auth.uid()) = user_id);

-- email_accounts
alter table public.email_accounts enable row level security;

create policy "email_accounts_select_own" on public.email_accounts
  for select using ((select auth.uid()) = user_id);

create policy "email_accounts_insert_own" on public.email_accounts
  for insert with check ((select auth.uid()) = user_id);

create policy "email_accounts_update_own" on public.email_accounts
  for update using ((select auth.uid()) = user_id);

create policy "email_accounts_delete_own" on public.email_accounts
  for delete using ((select auth.uid()) = user_id);

-- email_campaigns
alter table public.email_campaigns enable row level security;

create policy "email_campaigns_select_own" on public.email_campaigns
  for select using ((select auth.uid()) = user_id);

create policy "email_campaigns_insert_own" on public.email_campaigns
  for insert with check ((select auth.uid()) = user_id);

create policy "email_campaigns_update_own" on public.email_campaigns
  for update using ((select auth.uid()) = user_id);

-- ai_operations
alter table public.ai_operations enable row level security;

create policy "ai_operations_select_own" on public.ai_operations
  for select using ((select auth.uid()) = user_id);

create policy "ai_operations_insert_own" on public.ai_operations
  for insert with check ((select auth.uid()) = user_id);

-- stripe_events — NO RLS (service role only)

-- =============================================================================
-- Triggers
-- =============================================================================

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Auto-update updated_at on profiles
create or replace function public.update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.update_updated_at();

-- =============================================================================
-- RPC Functions
-- =============================================================================

-- Atomically increment a usage counter on profiles
create or replace function public.increment_usage(
  p_user_id uuid,
  p_field text,
  p_amount integer
)
returns void as $$
begin
  execute format(
    'update public.profiles set %I = %I + $1 where id = $2',
    p_field, p_field
  ) using p_amount, p_user_id;
end;
$$ language plpgsql security definer;

-- =============================================================================
-- Indexes
-- =============================================================================

create index idx_leads_user_id       on public.leads(user_id);
create index idx_leads_scrape_job_id on public.leads(scrape_job_id);
create index idx_leads_wa_status     on public.leads(wa_outreach_status)
  where wa_outreach_status != 'pending';
create index idx_leads_email_status  on public.leads(email_outreach_status)
  where email_outreach_status != 'pending';
create index idx_leads_clean_status  on public.leads(clean_status);
create index idx_scrape_jobs_user_id on public.scrape_jobs(user_id);
