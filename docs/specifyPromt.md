 

## Project Context

This is a **Next.js 14 (App Router)** local-first Google Maps lead scraper. The tech stack is:

- **Frontend**: Next.js 14 + React 18 + Tailwind CSS (dark theme, emerald accent)
- **Backend**: Next.js API Routes (server-side)
- **Scraping**: Playwright (headless Chromium, server-side only)
- **Database**: better-sqlite3 (local SQLite, file: `data/leads.db`)
- **Excel**: ExcelJS for export
- **Language**: TypeScript throughout

### Current Project Structure

```
google-maps-scraper/
├── src/
│   ├── app/
│   │   ├── page.tsx              ← Dashboard UI (single page app)
│   │   ├── layout.tsx            ← Root layout
│   │   ├── globals.css           ← Global styles (dark theme)
│   │   └── api/
│   │       ├── scrape/route.ts   ← POST: starts a scraping job
│   │       ├── jobs/route.ts     ← GET: list all jobs
│   │       ├── jobs/[id]/route.ts ← GET: job details + leads
│   │       ├── progress/[id]/route.ts ← GET: live progress polling
│   │       └── export/[id]/route.ts   ← GET: download .xlsx
│   └── lib/
│       ├── scraper.ts            ← Playwright scraping engine
│       ├── db.ts                 ← SQLite connection + schema
│       ├── excel.ts              ← Excel generation
│       └── types.ts              ← TypeScript interfaces
├── data/                         ← SQLite database (auto-created)
├── exports/                      ← Generated Excel files
├── tests/                        ← Playwright test scripts
└── package.json
```

### Current Database Schema

```sql
-- Jobs table
CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  query TEXT NOT NULL,
  location TEXT NOT NULL,
  status TEXT DEFAULT 'pending',  -- pending | scraping | completed | failed
  total_results INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME
);

-- Leads table
CREATE TABLE leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT NOT NULL,
  name TEXT,
  address TEXT,
  phone TEXT,
  website TEXT,
  email TEXT,
  rating REAL,
  review_count INTEGER,
  category TEXT,
  latitude REAL,
  longitude REAL,
  google_maps_url TEXT,
  place_id TEXT,
  opening_hours TEXT,
  scraped_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (job_id) REFERENCES jobs(id)
);
```

### Current Scraping Flow

1. User enters business type + location on dashboard
2. Frontend POSTs to `/api/scrape` → creates job in DB, returns jobId
3. Scraper runs in background (fire-and-forget) using Playwright
4. Frontend polls `/api/progress/[id]` every 2 seconds for live updates
5. Scraper scrolls Google Maps results feed, clicks each card, extracts data
6. Each lead saved to SQLite immediately (crash-safe)
7. On completion, user can view results in table and export to Excel

### Current Scraper Behavior (Problem)

The scraper currently scrolls the Google Maps results feed until it reaches the end of the list or stops after MAX_SCROLLS (20). This means the number of results is **unpredictable** — it depends on how many businesses Google loads (usually 20-120). The user has **no control** over how many leads to extract.

---

## Enhancement Requirements

I need **3 major enhancements** to this application:

---

### Enhancement 1: User-Controlled Lead Count

**Problem**: Currently the scraper extracts ALL results it finds (random 20-120). User cannot specify how many leads they want.

**Required Changes**:

1. **Frontend (page.tsx)**:
   - Add a **"Number of Leads"** input field (type: number) next to the existing "Business Type" and "Location" fields in the search form
   - Default value: 50
   - Min: 5, Max: 500
   - Show helper text below: "Google Maps shows ~120 per search. For more, we split into sub-searches."
   - The value is sent as `maxLeads` in the POST body to `/api/scrape`

2. **API Route (scrape/route.ts)**:
   - Accept `maxLeads` parameter from request body
   - Store it in the jobs table (add `max_leads INTEGER` column)
   - Pass it to the scraper function

3. **Scraper (scraper.ts)**:
   - Accept `maxLeads` parameter
   - Stop extracting cards once `results.length >= maxLeads`
   - During the scroll phase, stop scrolling once the visible card count exceeds `maxLeads`
   - During the extraction phase, loop only up to `maxLeads` cards (not all loaded cards)
   - Update progress percentage based on `maxLeads` as the denominator

4. **Database (db.ts)**:
   - Add `max_leads INTEGER DEFAULT 50` column to jobs table via migration or CREATE TABLE IF NOT EXISTS

---

### Enhancement 2: WhatsApp Messaging & Lead Outreach Page

**Goal**: After scraping leads, user can send WhatsApp messages to each lead directly from the app. This is a **new page** at `/outreach` that works like a CRM outreach tool.

**Reference**: The attached WhatsApp sender HTML tool (see below for key patterns to replicate).

#### 2A. New Page: `/outreach` (Outreach Dashboard)

Create a new page at `src/app/outreach/page.tsx` with:

**Layout (two-column)**:
- **Left sidebar (340px)**: Message editor + controls
- **Right content area**: Leads list with action buttons

**Left Sidebar contains**:
1. **Message Template Editor**:
   - A `<textarea>` (RTL direction, Arabic-friendly, min-height 200px) with a default WhatsApp marketing message template
   - The message supports variable placeholders: `{name}`, `{business}` — these get replaced with actual lead data when sending
   - Label: "✍️ نص الرسالة" (Message Text)

2. **Job Selector**:
   - A `<select>` dropdown listing all completed scraping jobs from the database
   - Format: "{query} in {location} — {total_results} leads — {date}"
   - When a job is selected, load its leads into the right panel
   - API: GET `/api/jobs` (already exists)

3. **Daily Send Counter**:
   - Display: "{count} / 40" with a progress bar
   - Stored in localStorage key `whatsapp_daily_sent` and `whatsapp_daily_date`
   - Auto-resets when date changes
   - Shows warning banner when count >= 30
   - "Reset Counter" button

4. **Action Buttons**:
   - "📋 Copy Message" — copies the current message template to clipboard
   - "💾 Export Progress" — exports leads with their outreach status to Excel

**Right Content Area contains**:

1. **Stats Bar** (top):
   - Total leads | Sent ✅ | Remaining | Skipped | No WhatsApp ❌
   - Same styling as header stats in current dashboard

2. **Filter Bar**:
   - Search input (search by name, neighborhood)
   - Filter buttons: All | Pending | Sent | Skipped | No WhatsApp

3. **Leads List** (scrollable cards):
   Each lead card shows:
   - Business name (bold)
   - Meta row: Phone | Neighborhood/City | Rating ⭐ | Reviews count
   - **Action buttons** (right side of card):
     - **"📨 إرسال" (Send)** button (green):
       - Takes the message from the textarea
       - Replaces `{name}` with lead.name
       - URL-encodes the message
       - Opens `https://wa.me/{phoneRaw}?text={encodedMessage}` in a new tab
       - Marks the lead as `sent` in the database
       - Increments the daily counter
       - Also copies the message to clipboard as fallback
     - **"❌ ليس واتساب" (No WhatsApp)** button:
       - Marks the lead as `nowa` (no WhatsApp) in the database
       - Grays out the card
     - **"تخطي" (Skip)** button:
       - Marks the lead as `skipped` in the database
   - Cards that are `sent` show a green "✅ تم الإرسال" badge instead of buttons
   - Cards that are `skipped` or `nowa` show their respective badges + an "↩️ Undo" button

#### 2B. Database Changes for Outreach Status

Add new columns to the `leads` table:
```sql
ALTER TABLE leads ADD COLUMN outreach_status TEXT DEFAULT 'pending';
-- Values: 'pending' | 'sent' | 'skipped' | 'nowa'
ALTER TABLE leads ADD COLUMN has_whatsapp BOOLEAN DEFAULT NULL;
-- NULL = unknown, 1 = yes, 0 = no
ALTER TABLE leads ADD COLUMN message_sent_at DATETIME DEFAULT NULL;
```

#### 2C. New API Routes for Outreach

1. **PATCH `/api/leads/[id]/status`**:
   - Body: `{ status: 'sent' | 'skipped' | 'nowa' | 'pending' }`
   - Updates `outreach_status` in the database
   - If status is 'sent', also sets `message_sent_at = CURRENT_TIMESTAMP`
   - If status is 'nowa', also sets `has_whatsapp = 0`
   - Returns updated lead

2. **GET `/api/leads?job_id={id}&status={filter}&search={term}`**:
   - Returns leads for a specific job with optional filtering
   - Supports: status filter (all/pending/sent/skipped/nowa)
   - Supports: search by name or address (LIKE query)
   - Returns leads sorted by: pending first, then sent, then skipped, then nowa

3. **GET `/api/outreach/stats?job_id={id}`**:
   - Returns: `{ total, sent, pending, skipped, nowa }`

#### 2D. Navigation

- Add a **top navigation bar** or **tab system** to switch between:
  - "⚡ Scraper" (current page.tsx dashboard)
  - "📨 Outreach" (new outreach page)
- Navigation should be persistent across pages (add to layout.tsx or create a shared Nav component)

---

### Enhancement 3: Lead Table Enhancements (Dashboard)

**On the existing dashboard (page.tsx)**, enhance the results table:

1. **WhatsApp Quick Link Column**:
   - Add a "WhatsApp" column to the results table
   - Each row shows a green WhatsApp icon/button
   - Clicking it opens `https://wa.me/{phoneRaw}` in a new tab (basic link without message)
   - If lead has no phone, show a gray "—" dash

2. **Status Indicators in Table**:
   - Add a "Status" column showing outreach status with colored badges:
     - Pending: gray dot
     - Sent: green badge "✅"
     - Skipped: yellow badge "⏭️"
     - No WA: red badge "❌"

3. **Inline Status Update**:
   - User can click the status badge to cycle through statuses
   - Or add a small dropdown to change status directly from the table
   - Changes persist to the database via PATCH `/api/leads/[id]/status`

---

## Technical Constraints

- **No external services**: Everything runs locally (no Twilio, no WhatsApp Business API)
- **WhatsApp sending** is via `wa.me` links (opens WhatsApp Web/Desktop) — NOT automated sending
- **Database**: Keep using better-sqlite3, no migrations framework — use `CREATE TABLE IF NOT EXISTS` and `ALTER TABLE` with try-catch for adding columns
- **Styling**: Keep the existing dark theme (bg: #0a0a0f, cards: #12121a, accent: emerald-500). Use Tailwind CSS classes consistently.
- **RTL Support**: The outreach page should support Arabic text (dir="rtl" on textareas, Arabic labels for buttons). But the overall app layout stays LTR.
- **No Authentication**: This is a local-only tool, no login needed
- **State Management**: Use React useState/useEffect hooks, no Redux or external state libraries
- **API Patterns**: Follow existing patterns — NextResponse.json() for responses, try-catch error handling

## File Change Summary

### New Files to Create:
- `src/app/outreach/page.tsx` — Outreach dashboard page
- `src/app/api/leads/[id]/status/route.ts` — PATCH lead outreach status
- `src/app/api/leads/route.ts` — GET leads with filtering
- `src/app/api/outreach/stats/route.ts` — GET outreach statistics
- `src/components/Nav.tsx` — Shared navigation component

### Files to Modify:
- `src/lib/db.ts` — Add new columns (outreach_status, has_whatsapp, message_sent_at, max_leads)
- `src/lib/types.ts` — Update Lead and Job interfaces
- `src/lib/scraper.ts` — Accept and respect maxLeads parameter
- `src/lib/excel.ts` — Include outreach status columns in export
- `src/app/api/scrape/route.ts` — Accept maxLeads from request body
- `src/app/page.tsx` — Add maxLeads input field, WhatsApp column, status column, navigation
- `src/app/layout.tsx` — Include Nav component

```

---

## USAGE INSTRUCTIONS

### Step 1: Initialize SpecKit in your project
```bash
cd google-maps-scraper
npx speckit init
```

### Step 2: Run the /specify command
```bash
npx speckit specify
```

When prompted for the specification, paste the entire PROMPT section above (everything between the ``` markers).

### Step 3: Review the generated spec
SpecKit will create a specification file (usually in `.speckit/` or `specs/` directory). Review it to make sure all 3 enhancements are captured correctly.

### Step 4: Implement
```bash
npx speckit implement
```

This will generate the code changes based on the specification.

### Step 5: Verify
After implementation, test each enhancement:

```bash
# Start the app
npm run dev

# Test Enhancement 1: Set "Number of Leads" to 10, run a scrape, verify it stops at 10
# Test Enhancement 2: Go to /outreach, select a job, click Send on a lead
# Test Enhancement 3: Check the results table for WhatsApp and Status columns
```

---

## QUICK REFERENCE: Key Patterns from Existing Code

### How the scraper accepts parameters (scrape/route.ts):
```typescript
// Current:
const { query, location } = await req.json();
// After enhancement:
const { query, location, maxLeads } = await req.json();
```

### How the scraper function signature should change (scraper.ts):
```typescript
// Current:
export async function scrapeGoogleMaps(jobId: string, query: string, location: string)
// After enhancement:
export async function scrapeGoogleMaps(jobId: string, query: string, location: string, maxLeads: number = 50)
```

### How the scraper should stop at maxLeads (scraper.ts):
```typescript
// In the extraction loop, change:
for (let i = 0; i < totalCards; i++) {
// To:
const cardsToExtract = Math.min(totalCards, maxLeads);
for (let i = 0; i < cardsToExtract; i++) {
```

### How wa.me links work:
```typescript
// Basic link (no message):
`https://wa.me/${phoneRaw}`

// With pre-filled message:
`https://wa.me/${phoneRaw}?text=${encodeURIComponent(message)}`

// With variable replacement:
const personalizedMsg = message
  .replace('{name}', lead.name)
  .replace('{business}', lead.category);
const waLink = `https://wa.me/${phoneRaw}?text=${encodeURIComponent(personalizedMsg)}`;
```

### How to add columns safely (db.ts):
```typescript
// Safe column addition (won't crash if column exists):
try {
  db.exec("ALTER TABLE leads ADD COLUMN outreach_status TEXT DEFAULT 'pending'");
} catch (e) {
  // Column already exists, ignore
}
```