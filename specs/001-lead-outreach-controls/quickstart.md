# Quickstart: Lead Outreach Controls

**Feature**: 001-lead-outreach-controls
**Branch**: `001-lead-outreach-controls`

## Prerequisites

- Node.js installed
- Dependencies installed: `npm install`
- Playwright browser: `npm run setup`

## Development

```bash
npm run dev
```

Opens at http://localhost:3000

## Feature Walkthrough

### 1. Scrape with Lead Count Control

1. Go to http://localhost:3000 (Scraper page)
2. Enter a business type (e.g., "restaurants") and location (e.g., "Riyadh")
3. Set "Number of Leads" to desired count (5-500, default 50)
4. Click "Start Scraping"
5. Scraper stops once target count is reached

### 2. Outreach Dashboard

1. Click "Outreach" in the navigation bar
2. Select a completed job from the dropdown
3. Edit the message template (supports Arabic RTL)
4. Use `{name}` and `{business}` as placeholders
5. Click "Send" on a lead card → opens WhatsApp with personalized message
6. Track daily sends via the counter (warns at 30, persistent warning at 40)

### 3. Lead Management

- **Filter**: Use status filter buttons (All/Pending/Sent/Skipped/No WhatsApp)
- **Search**: Type in the search box to filter by name or address
- **Status change**: Click action buttons on lead cards or status badges in the table
- **Undo**: Revert skipped/nowa leads back to pending

### 4. Export

- From the scraper dashboard: use existing Export button (now includes outreach columns)
- Exports include: Outreach Status, Has WhatsApp, Message Sent At columns

## Key Files

| File | Purpose |
|------|---------|
| `src/lib/db.ts` | Database schema with outreach columns |
| `src/lib/types.ts` | TypeScript interfaces |
| `src/lib/scraper.ts` | Scraper with maxLeads support |
| `src/components/Nav.tsx` | Navigation component |
| `src/app/page.tsx` | Scraper dashboard (enhanced) |
| `src/app/outreach/page.tsx` | Outreach dashboard |
| `src/app/api/leads/route.ts` | Leads listing API |
| `src/app/api/leads/[id]/status/route.ts` | Status update API |
| `src/app/api/outreach/stats/route.ts` | Outreach statistics API |

## Database

SQLite database at `data/leads.db`. Schema auto-migrates on first access via `getDB()`.

## localStorage Keys

| Key | Purpose |
|-----|---------|
| `whatsapp_daily_sent` | Daily send counter |
| `whatsapp_daily_date` | Counter reset date |
| `outreach_message_template` | Saved message template |
