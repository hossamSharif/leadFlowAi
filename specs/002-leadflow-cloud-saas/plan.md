# Implementation Plan: LeadFlow AI Cloud SaaS Platform

**Branch**: `002-leadflow-cloud-saas` | **Date**: 2026-04-05 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/002-leadflow-cloud-saas/spec.md`

## Summary

Transform LeadFlow AI from a local-only Next.js app (Playwright scraping + SQLite + single-user) into a multi-tenant cloud SaaS with Supabase (Auth + PostgreSQL + RLS), Apify API scraping, AI pipeline (Claude Sonnet/Opus for cleaning/research/crafting), WhatsApp outreach (Baileys on Railway), email campaigns (Resend), and Stripe subscription billing. Background jobs handled by Inngest (Vercel-native step functions) except the WhatsApp worker which runs as a standalone process on Railway.

## Technical Context

**Language/Version**: TypeScript 5.7 on Node.js 18+
**Framework**: Next.js 14.2 (App Router) + React 18.3
**Primary Dependencies**: `@supabase/ssr`, `@supabase/supabase-js`, `apify-client`, `@anthropic-ai/sdk`, `firecrawl`, `resend`, `stripe`, `inngest`, `@whiskeysockets/baileys`, `shadcn/ui`, `tailwindcss`
**Storage**: PostgreSQL via Supabase (replaces SQLite)
**Testing**: Vitest (unit) + Playwright (E2E)
**Target Platform**: Vercel (Next.js) + Railway (Baileys worker)
**Project Type**: Multi-tenant SaaS web application
**Performance Goals**: 100 concurrent users, scrape job completion <5min for 200 leads, AI cleaning <2min for 200 leads, dashboard load <2s
**Constraints**: Vercel Pro function timeout (60s, configurable to 300s), Inngest step functions for long-running jobs, Baileys worker needs persistent process
**Scale/Scope**: 4 plan tiers, 7 database tables + 1 idempotency table, ~30 API endpoints, 8 pages, 9 user stories

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

No constitution file exists for this project. Gate is bypassed. Constitution should be created via `/speckit.constitution` before production deployment.

**Post-Phase 1 re-check**: N/A (no constitution defined).

## Project Structure

### Documentation (this feature)

```text
specs/002-leadflow-cloud-saas/
├── plan.md              # This file
├── research.md          # Phase 0 output — technology decisions & rationale
├── data-model.md        # Phase 1 output — all database entities & relationships
├── quickstart.md        # Phase 1 output — setup & environment guide
├── contracts/
│   └── api.md           # Phase 1 output — all API endpoint contracts
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── (auth)/                    # Auth route group (public)
│   │   ├── login/page.tsx
│   │   ├── signup/page.tsx
│   │   └── callback/route.ts     # OAuth callback
│   ├── (dashboard)/               # Protected route group
│   │   ├── layout.tsx             # Shared nav + layout
│   │   ├── dashboard/page.tsx     # Overview dashboard
│   │   ├── scraper/page.tsx       # Scrape UI
│   │   ├── ai-studio/page.tsx     # AI clean/research/craft tabs
│   │   ├── whatsapp/page.tsx      # WhatsApp outreach
│   │   ├── email/
│   │   │   ├── page.tsx           # Campaign list
│   │   │   └── [campaignId]/page.tsx  # Campaign detail
│   │   └── settings/
│   │       ├── page.tsx           # Profile settings
│   │       ├── billing/page.tsx   # Billing & usage
│   │       ├── whatsapp/page.tsx  # WA connection
│   │       └── email/page.tsx     # Email accounts
│   ├── api/
│   │   ├── scrape/                # Scraping endpoints
│   │   ├── ai/                    # AI pipeline endpoints
│   │   ├── whatsapp/              # WhatsApp endpoints
│   │   ├── email/                 # Email endpoints
│   │   ├── billing/               # Billing endpoints
│   │   ├── webhooks/              # Stripe, Resend, Apify webhooks
│   │   └── inngest/route.ts       # Inngest function handler
│   ├── landing/page.tsx           # Existing landing page (untouched)
│   ├── page.tsx                   # Redirect: / → landing or dashboard
│   ├── layout.tsx                 # Root layout
│   └── globals.css
├── components/
│   ├── nav/                       # Navigation components
│   ├── landing/                   # Existing landing page components
│   └── ui/                        # shadcn/ui components
├── lib/
│   ├── supabase/
│   │   ├── client.ts              # Browser client
│   │   ├── server.ts              # Server client
│   │   └── middleware.ts          # Token refresh utility
│   ├── scraping/
│   │   ├── apify.ts               # Apify API client
│   │   └── field-mapper.ts        # Apify output → Lead schema
│   ├── ai/
│   │   ├── claude.ts              # Claude API client wrapper
│   │   ├── cleaner.ts             # Lead cleaning logic
│   │   ├── researcher.ts          # Lead research logic
│   │   └── crafter.ts             # Message crafting logic
│   ├── billing/
│   │   ├── plans.ts               # Plan definitions & limits
│   │   ├── usage.ts               # Usage checking utility
│   │   ├── guards.ts              # Plan requirement checks
│   │   └── stripe.ts              # Stripe client wrapper
│   ├── email/
│   │   ├── resend.ts              # Resend API client
│   │   └── campaign-handler.ts    # Campaign execution logic
│   ├── whatsapp/
│   │   └── client.ts              # Redis-based WA worker communication
│   ├── inngest/
│   │   ├── client.ts              # Inngest client setup
│   │   └── functions.ts           # All Inngest function definitions
│   ├── utils/
│   │   ├── crypto.ts              # AES-256 encrypt/decrypt
│   │   └── excel.ts               # Excel export (existing, adapted)
│   ├── firebase.ts                # Existing Firebase (landing page)
│   └── types.ts                   # All TypeScript interfaces
├── middleware.ts                   # Next.js middleware (auth check + token refresh)
└── types/
    └── index.ts                   # Database types (matches Supabase schema)

worker/                            # Separate Baileys worker (Railway)
├── package.json
├── tsconfig.json
├── Dockerfile
├── index.ts                       # Entry point
├── session-manager.ts             # Baileys session lifecycle
├── message-sender.ts              # Message sending with delays
└── queue-handler.ts               # Redis pub/sub consumer

supabase/
└── migrations/
    └── 001_initial_schema.sql     # All tables, RLS, triggers, indexes
```

**Structure Decision**: Next.js App Router monorepo structure with route groups for auth/dashboard separation. The Baileys WhatsApp worker is a separate Node.js project in `worker/` with its own `package.json` and Dockerfile, deployed independently to Railway. This two-process architecture is necessary because Baileys requires persistent WebSocket connections that cannot run in Vercel's serverless environment.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Separate `worker/` service | Baileys requires persistent WebSocket connections for WhatsApp | Vercel serverless functions cannot maintain persistent connections; Baileys sockets use ~50-100MB RAM each and must stay alive |
| Inngest for background jobs | Vercel function timeouts (60-300s) cannot handle long scraping/AI batch jobs | Bull/BullMQ requires persistent Redis connections incompatible with Vercel serverless; Inngest step functions split work within timeout limits |
| Upstash Redis for WA communication | Baileys worker on Railway needs to communicate with Vercel API routes | Direct HTTP would require the worker to expose endpoints; Redis pub/sub provides bidirectional communication (QR codes, progress, commands) |
