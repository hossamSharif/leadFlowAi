# Quickstart: LeadFlow AI Cloud SaaS Platform

**Branch**: `002-leadflow-cloud-saas` | **Date**: 2026-04-05

---

## Prerequisites

- Node.js 18+ and npm
- Supabase account (free tier works for development)
- Apify account (free tier: $5 credit)
- Anthropic API key
- Firecrawl account (free tier: 500 credits)
- Resend account (free tier: 3K emails/month)
- Stripe account (test mode for development)
- Upstash Redis account (free tier works)

---

## Environment Setup

1. **Clone and install**:
```bash
git clone <repo-url>
cd google-maps-scraper1
git checkout 002-leadflow-cloud-saas
npm install
```

2. **Create `.env.local`** from `.env.example`:
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Apify
APIFY_API_TOKEN=apify_api_...

# Anthropic Claude
ANTHROPIC_API_KEY=sk-ant-...

# Firecrawl
FIRECRAWL_API_KEY=fc-...

# Resend
# (Users provide their own Resend API keys via the app)

# Stripe
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Encryption (for stored API keys)
ENCRYPTION_KEY=<32-byte-hex-string>

# Inngest (background jobs)
INNGEST_EVENT_KEY=...
INNGEST_SIGNING_KEY=...

# Upstash Redis (for Baileys worker communication)
UPSTASH_REDIS_REST_URL=https://...
UPSTASH_REDIS_REST_TOKEN=...

# Firebase (existing landing page waitlist)
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=...
```

3. **Run Supabase migrations**: Execute the SQL migration in the Supabase SQL Editor (creates all tables, RLS policies, triggers, indexes).

4. **Configure Stripe**: Create products and prices in Stripe Dashboard (test mode). Set up webhook endpoint pointing to `/api/webhooks/stripe`.

5. **Start development**:
```bash
npm run dev
```

---

## Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com)
2. Go to Settings → API to get your URL and keys
3. Enable Google OAuth in Authentication → Providers → Google
4. Run the migration SQL (provided in Task 2) in the SQL Editor

---

## Stripe Setup (Test Mode)

1. Create products in Dashboard → Products:
   - Starter ($29/mo)
   - Growth ($79/mo)
   - Agency ($199/mo)
2. Note each price ID (`price_...`)
3. Set up webhook: Developers → Webhooks → Add endpoint
   - URL: `https://your-app.vercel.app/api/webhooks/stripe`
   - Events: `checkout.session.completed`, `invoice.payment_succeeded`, `customer.subscription.updated`, `customer.subscription.deleted`
4. Copy the webhook signing secret to `STRIPE_WEBHOOK_SECRET`

---

## Railway Worker Setup (for WhatsApp)

1. Create a new Railway project
2. Add a service from the `worker/` directory
3. Set environment variables: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
4. Deploy via Dockerfile

---

## Development Workflow

```bash
# Start Next.js dev server
npm run dev

# In another terminal, start Inngest dev server (for background jobs)
npx inngest-cli@latest dev

# TypeScript check
npm run build

# Lint
npm run lint
```

---

## Key URLs (Development)

| URL | Description |
|---|---|
| `http://localhost:3000` | Landing page |
| `http://localhost:3000/login` | Login page |
| `http://localhost:3000/signup` | Signup page |
| `http://localhost:3000/dashboard` | Dashboard |
| `http://localhost:3000/scraper` | Scraper page |
| `http://localhost:3000/ai-studio` | AI Studio |
| `http://localhost:3000/whatsapp` | WhatsApp outreach |
| `http://localhost:3000/email` | Email campaigns |
| `http://localhost:3000/settings` | Settings |
| `http://localhost:8288` | Inngest dev dashboard |

---

## Verification Checklist

After initial setup:
- [ ] `npm run dev` starts without errors
- [ ] Landing page at `/` loads (existing Firebase waitlist)
- [ ] Supabase client connects (check browser console)
- [ ] Can create account via `/signup`
- [ ] Profile auto-created in `profiles` table
- [ ] Login redirects to `/dashboard`
- [ ] Unauthenticated access to `/dashboard` redirects to `/login`
- [ ] Two test accounts cannot see each other's data
