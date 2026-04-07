# 

## Specification Reference

Feature Branch: `001-lead-outreach-controls`
Spec file: (reference the spec generated from /specify — "Lead Outreach Controls")

## Current Codebase State

This is a working Next.js 14 (App Router) application with:
- Playwright-based Google Maps scraper (server-side)
- SQLite database via better-sqlite3
- Single-page dashboard at `/` (page.tsx)
- 5 API routes under `/api/`
- Dark theme UI with Tailwind CSS (bg: #0a0a0f, accent: emerald)
- All TypeScript, no external state management

### Existing Files That Will Be Modified

```
src/lib/db.ts              — SQLite schema + connection (currently: jobs + leads tables)
src/lib/types.ts           — TypeScript interfaces (Job, Lead, ScrapedBusiness)
src/lib/scraper.ts         — Playwright engine (scrapeGoogleMaps function, getJobProgress)
src/lib/excel.ts           — ExcelJS export (generateExcel function)
src/app/page.tsx           — Dashboard UI (~400 lines, React client component)
src/app/layout.tsx         — Root layout (minimal, just html/body wrapper)
src/app/api/scrape/route.ts — POST handler, accepts {query, location}, creates job
```

### New Files That Will Be Created

```
src/components/Nav.tsx              — Shared navigation component
src/app/outreach/page.tsx           — Outreach dashboard (new page)
src/app/api/leads/route.ts         — GET leads with filtering
src/app/api/leads/[id]/status/route.ts — PATCH lead outreach status
src/app/api/outreach/stats/route.ts    — GET outreach statistics
```

---

## Implementation Constraints

1. **No breaking changes**: Existing scraping + export flow must keep working throughout
2. **Database migrations**: Use `ALTER TABLE ... ADD COLUMN` wrapped in try-catch (no migration framework). Run in getDB() initialization so columns are added on first access.
3. **Incremental delivery**: Each task should result in a working app — no task should leave the app in a broken state
4. **Shared patterns**: Follow existing code patterns exactly:
   - API routes use `NextRequest`/`NextResponse.json()`
   - Error handling: try-catch with `console.error` + 500 response
   - DB access: `getDB()` singleton from `src/lib/db.ts`
   - Client components: `'use client'` directive, useState/useEffect hooks
5. **Styling**: Tailwind CSS only, match existing dark theme tokens:
   - Background: `bg-[#0a0a0f]`, Cards: `bg-[#12121a]`, Borders: `border-gray-800`
   - Accent: `emerald-500/400`, Text: `gray-100/400/500/600`
   - Font: IBM Plex Sans (already loaded in globals.css)
6. **No new dependencies**: Use only packages already in package.json (react, next, better-sqlite3, exceljs, playwright, uuid, tailwindcss)
7. **localStorage for client-only state**: Daily send counter and message template persistence use localStorage (not database)

---

## Task Breakdown Guidance

Please organize the implementation into **sequential tasks** following this priority order from the spec:

### Phase 1: Foundation (must be done first)

**Task 1 — Database Schema Evolution**
- Modify: `src/lib/db.ts`
- Add columns to `jobs` table: `max_leads INTEGER DEFAULT 50`
- Add columns to `leads` table: `outreach_status TEXT DEFAULT 'pending'`, `has_whatsapp BOOLEAN DEFAULT NULL`, `message_sent_at DATETIME DEFAULT NULL`
- Use ALTER TABLE with try-catch for each column (safe for existing databases)
- Add these in the `getDB()` function after CREATE TABLE statements
- Modify: `src/lib/types.ts`
- Add `maxLeads` to Job interface
- Add `outreach_status`, `has_whatsapp`, `message_sent_at` to Lead interface
- Add new type: `OutreachStatus = 'pending' | 'sent' | 'skipped' | 'nowa'`
- **Test**: Run `npm run dev`, verify app starts without errors, existing features work

**Task 2 — Navigation Component**
- Create: `src/components/Nav.tsx`
- Client component with two links: "⚡ Scraper" (/) and "📨 Outreach" (/outreach)
- Use `usePathname()` from `next/navigation` to highlight active link
- Dark theme styling matching existing header
- Modify: `src/app/layout.tsx`
- Import and render Nav component above `{children}`
- Modify: `src/app/page.tsx`
- Remove or adapt the existing header to work with the new Nav (avoid duplicate headers)
- **Test**: Click navigation links, verify both pages are accessible (outreach can be empty placeholder)

### Phase 2: Lead Count Control (User Story 1 — P1)

**Task 3 — Frontend: Max Leads Input**
- Modify: `src/app/page.tsx`
- Add "Number of Leads" number input to the search form (between Location and Start button)
- Default: 50, min: 5, max: 500, step: 5
- Helper text below input: "Google Maps loads ~120 per search. For more results, try splitting by neighborhood."
- Include `maxLeads` in the POST body to `/api/scrape`
- Validate before submission: show error if outside 5-500 range
- **Test**: Set to 10, start scrape, verify the value is sent in the API request

**Task 4 — Backend: Scraper Respects Max Leads**
- Modify: `src/app/api/scrape/route.ts`
- Accept `maxLeads` from request body (default 50 if not provided)
- Store in jobs table: `db.prepare('INSERT INTO jobs (id, query, location, status, max_leads) VALUES (?, ?, ?, ?, ?)')`
- Pass to `scrapeGoogleMaps(jobId, query, location, maxLeads)`
- Modify: `src/lib/scraper.ts`
- Add `maxLeads: number = 50` parameter to `scrapeGoogleMaps()`
- In scroll phase: stop scrolling when visible card count >= maxLeads (change condition in while loop)
- In extraction phase: `const cardsToExtract = Math.min(totalCards, maxLeads)` then loop to `cardsToExtract`
- In progress calculation: use `maxLeads` as denominator: `const pct = 30 + ((i + 1) / cardsToExtract) * 65`
- In completion: `total_results` = actual results.length (not maxLeads)
- **Test**: Set maxLeads to 10, scrape, verify exactly 10 leads (or fewer if not enough results)

### Phase 3: API Routes for Outreach (backend before frontend)

**Task 5 — API: Lead Status Update**
- Create: `src/app/api/leads/[id]/status/route.ts`
- PATCH handler: accepts `{ status: 'pending' | 'sent' | 'skipped' | 'nowa' }`
- Updates `outreach_status` in leads table
- If status is 'sent': also set `message_sent_at = CURRENT_TIMESTAMP`
- If status is 'nowa': also set `has_whatsapp = 0`
- If status is 'pending': clear `message_sent_at = NULL`, set `has_whatsapp = NULL`
- Returns updated lead row
- **Test**: Use curl/Postman: `PATCH /api/leads/1/status` with `{"status":"sent"}`, verify DB updates

**Task 6 — API: Leads Listing with Filters**
- Create: `src/app/api/leads/route.ts`
- GET handler with query params: `job_id` (required), `status` (optional), `search` (optional)
- SQL query: `SELECT * FROM leads WHERE job_id = ?` with dynamic WHERE clauses
- Status filter: `AND outreach_status = ?`
- Search filter: `AND (name LIKE ? OR address LIKE ?)` with `%term%`
- Sort: pending first, then sent, then skipped, then nowa (use CASE in ORDER BY)
- Returns: `{ leads: [...], total: number }`
- **Test**: `GET /api/leads?job_id={id}&status=pending&search=hotel`, verify filtered results

**Task 7 — API: Outreach Statistics**
- Create: `src/app/api/outreach/stats/route.ts`
- GET handler with query param: `job_id` (required)
- Returns aggregated counts: `{ total, sent, pending, skipped, nowa }`
- SQL: `SELECT outreach_status, COUNT(*) as count FROM leads WHERE job_id = ? GROUP BY outreach_status`
- **Test**: `GET /api/outreach/stats?job_id={id}`, verify counts match database

### Phase 4: Outreach Dashboard (User Story 2 — P2)

**Task 8 — Outreach Page: Layout + Job Selector + Message Editor**
- Create: `src/app/outreach/page.tsx`
- Two-column layout: sidebar (340px) + content area
- Sidebar contains:
  - Job selector dropdown (fetch from GET `/api/jobs`, filter where status === 'completed')
  - Message template textarea (RTL, dir="rtl", Arabic default message)
  - Message persisted to localStorage key `outreach_message_template`
  - Daily counter display (read from localStorage `whatsapp_daily_sent` + `whatsapp_daily_date`)
  - Auto-reset when date changes
  - Copy Message button + Reset Counter button
- Content area: empty state "Select a job to start outreach"
- **Test**: Navigate to /outreach, verify layout renders, job dropdown loads, message editor works, daily counter shows

**Task 9 — Outreach Page: Stats Bar + Filters + Lead Cards**
- Continue: `src/app/outreach/page.tsx`
- When job is selected:
  - Fetch stats from GET `/api/outreach/stats?job_id={id}`
  - Display stats bar: Total | Sent | Remaining | Skipped | No WhatsApp
  - Fetch leads from GET `/api/leads?job_id={id}`
- Filter bar: search input + filter buttons (All/Pending/Sent/Skipped/No WhatsApp)
  - Filters call API with `status` and `search` params
- Lead cards (scrollable list):
  - Each card shows: name, phone, neighborhood, rating, reviews
  - Action buttons based on outreach_status:
    - pending → Send (green) + No WhatsApp (red outline) + Skip (gray outline)
    - sent → Green "✅ تم الإرسال" badge
    - skipped → Yellow badge + Undo button
    - nowa → Red badge + Undo button
- **Test**: Select a job, verify leads load, filters work, cards display correctly

**Task 10 — Outreach Page: Send / Skip / Undo Actions**
- Continue: `src/app/outreach/page.tsx`
- Send action:
  1. Get message from textarea
  2. Replace `{name}` with lead.name, `{business}` with lead.category
  3. URL-encode the personalized message
  4. Open `https://wa.me/${lead.phone}?text=${encodedMsg}` in new tab (window.open)
  5. Copy message to clipboard (navigator.clipboard.writeText)
  6. Call PATCH `/api/leads/${id}/status` with `{status: 'sent'}`
  7. Increment daily counter in localStorage
  8. Refresh lead card + stats
  9. If daily count >= 40: show persistent warning banner (warn only, don't block)
  10. If daily count >= 30: show approaching-limit warning
- Skip action:
  1. Call PATCH `/api/leads/${id}/status` with `{status: 'skipped'}`
  2. Refresh card + stats
- No WhatsApp action:
  1. Call PATCH `/api/leads/${id}/status` with `{status: 'nowa'}`
  2. Refresh card + stats
- Undo action:
  1. Call PATCH `/api/leads/${id}/status` with `{status: 'pending'}`
  2. Refresh card + stats
  3. Do NOT decrement daily counter
- Edge case: leads with no phone → disable Send button, show gray text "لا يوجد رقم"
- **Test**: Click Send on a lead, verify WhatsApp opens, lead marked sent, counter increments. Skip a lead, undo it. Mark as No WhatsApp, undo it.

### Phase 5: Dashboard Enhancements (User Story 3 — P3)

**Task 11 — Dashboard: WhatsApp Column + Status Column**
- Modify: `src/app/page.tsx`
- Add "WA" column to the results table (between Phone and Website columns):
  - If lead has phone: green WhatsApp icon button, onClick opens `https://wa.me/${phone}` in new tab
  - If no phone: gray dash "—"
- Add "Status" column (last column):
  - Show colored badge based on outreach_status:
    - pending: small gray dot
    - sent: green "✅" badge
    - skipped: yellow "⏭️" badge
    - nowa: red "❌" badge
  - On badge click: show a small dropdown with 4 options (pending/sent/skipped/nowa)
  - On selection: call PATCH `/api/leads/${id}/status`, update badge immediately (optimistic update)
- Update the existing `loadJob` function to also fetch outreach_status from the API response
- **Test**: View results table, verify WA column with clickable icons, verify status badges, click badge to change status

### Phase 6: Export Enhancement (User Story 5 — P3)

**Task 12 — Export with Outreach Status**
- Modify: `src/lib/excel.ts`
- Add new columns to the Leads sheet: "Outreach Status", "Has WhatsApp", "Message Sent At"
- Map outreach_status values to Arabic labels: sent→"تم الإرسال", skipped→"تم التخطي", nowa→"ليس واتساب", pending→"لم يرسل"
- Add "Export Progress" button on outreach page (already wired in Task 8, this task adds the backend)
- Create or reuse export endpoint: GET `/api/export/[id]` already exists — ensure it includes new columns
- **Test**: Export Excel from outreach page, open file, verify outreach columns present with correct Arabic labels

---

## Task Dependency Graph

```
Task 1 (DB Schema)
  ├── Task 2 (Navigation)
  │     └── Task 8 (Outreach Layout) → Task 9 (Lead Cards) → Task 10 (Actions)
  ├── Task 3 (Max Leads Input) → Task 4 (Scraper Limit)
  ├── Task 5 (Status API) ──┐
  ├── Task 6 (Leads API) ───┼── Task 9 (depends on APIs)
  ├── Task 7 (Stats API) ───┘
  ├── Task 11 (Dashboard Columns) — depends on Task 5
  └── Task 12 (Export) — depends on Task 1
```

**Critical Path**: Task 1 → Task 5/6/7 (parallel) → Task 8 → Task 9 → Task 10

**Safe Parallel Work**:
- Tasks 3+4 (max leads) can be done in parallel with Tasks 5+6+7 (APIs)
- Task 2 (nav) can be done right after Task 1
- Task 11 (dashboard columns) can start after Task 5
- Task 12 (export) can be done anytime after Task 1

---

## Risk Areas & Guidance

1. **Database column additions**: The ALTER TABLE try-catch pattern is safe but must handle the case where the app is run for the first time (no existing table) vs. upgrading (table exists, columns missing). The CREATE TABLE should include all new columns, AND the ALTER TABLE should add them for existing DBs.

2. **Phone number formatting**: The scraper stores phone numbers as-is from Google Maps. These may include country codes, spaces, dashes, or parentheses. The wa.me link needs digits only. Add a utility function: `cleanPhone(phone: string): string` that strips all non-digit characters except leading `+`. Use this when building WhatsApp URLs.

3. **Outreach page state management**: The outreach page has multiple pieces of state (selected job, leads list, filters, stats, daily counter, message template). Keep it manageable by:
   - Using separate useState hooks for each concern
   - Creating small helper functions for API calls
   - Avoiding premature abstraction — one file is fine for now

4. **Daily counter across tabs**: Since localStorage is synchronous and shared across tabs, reading the counter fresh before each increment prevents stale counts. Pattern: read → increment → write (not: read on mount → increment in memory → write).

5. **Scraper maxLeads interaction with scroll**: The scroll loop should check `if (currentCount >= maxLeads) break` in addition to the existing "end of list" check. This avoids unnecessary scrolling when we already have enough cards loaded.

---

## Verification Checklist (Per Task)

After each task, verify:
- [ ] `npm run dev` starts without errors
- [ ] Existing scraping flow still works (no regressions)
- [ ] New feature works as described in the task's test
- [ ] TypeScript compiles without errors
- [ ] No console errors in browser
- [ ] Database handles both fresh install and upgrade scenarios
```