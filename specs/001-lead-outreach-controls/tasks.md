# Tasks: Lead Outreach Controls

**Input**: Design documents from `/specs/001-lead-outreach-controls/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Not requested. Manual testing only (verify via `npm run dev` + browser).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US4)
- Includes exact file paths in descriptions

## Phase 1: Setup

**Purpose**: Add shared type definitions needed by all user stories

- [X] T001 Add outreach types and updated interfaces in src/lib/types.ts

  **Details**: Add `OutreachStatus` type (`'pending' | 'sent' | 'skipped' | 'nowa'`). Update `Job` interface to include `max_leads?: number`. Update `Lead` interface to include `outreach_status?: OutreachStatus`, `has_whatsapp?: boolean | null`, `message_sent_at?: string | null`. Follow existing type patterns in the file.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database schema changes that MUST be complete before ANY user story can be implemented

**CRITICAL**: No user story work can begin until this phase is complete

- [X] T002 Add outreach columns via ALTER TABLE migrations in src/lib/db.ts

  **Details**: In `getDB()`, after existing `CREATE TABLE IF NOT EXISTS` statements, update them to include new columns for fresh installs. Then add ALTER TABLE migrations wrapped in individual try-catch blocks (per research.md R1 pattern):
  - `ALTER TABLE jobs ADD COLUMN max_leads INTEGER DEFAULT 50`
  - `ALTER TABLE leads ADD COLUMN outreach_status TEXT DEFAULT 'pending'`
  - `ALTER TABLE leads ADD COLUMN has_whatsapp BOOLEAN DEFAULT NULL`
  - `ALTER TABLE leads ADD COLUMN message_sent_at DATETIME DEFAULT NULL`

  Each ALTER wrapped in its own try-catch so existing columns don't cause errors.

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 4 - Navigate Between Scraper and Outreach (Priority: P1)

**Goal**: Persistent navigation bar with links to Scraper and Outreach pages, with active page highlighting

**Independent Test**: Click navigation links and verify both pages load correctly and the current page is highlighted

### Implementation for User Story 4

- [X] T003 [P] [US4] Create Nav component with Scraper and Outreach links in src/components/Nav.tsx

  **Details**: Create `src/components/` directory if needed. Build a `'use client'` Nav component using Tailwind (dark theme). Include two links: "Scraper" (`/`) and "Outreach" (`/outreach`). Use `usePathname()` from `next/navigation` to highlight the active page link. Style consistent with existing dark theme (zinc/gray palette). Keep navigation bar fixed/persistent at top.

- [X] T004 [US4] Integrate Nav component into root layout in src/app/layout.tsx

  **Details**: Import and render `<Nav />` inside the `<body>` of the root layout, above `{children}`. Ensure the Nav appears on every page. Do not modify existing layout styles or metadata beyond adding the Nav.

**Checkpoint**: Navigation between Scraper and Outreach works. Both pages accessible via nav links.

---

## Phase 4: User Story 1 - Control Number of Leads to Scrape (Priority: P1) MVP

**Goal**: Users can specify a target lead count (5-500) before scraping, and the scraper respects the limit

**Independent Test**: Start a scrape with a target of 10 leads and verify the scraper stops at 10. Set target to 200 for a sparse query and verify it completes gracefully with fewer results.

### Implementation for User Story 1

- [X] T005 [P] [US1] Add maxLeads parameter to scrapeGoogleMaps() in src/lib/scraper.ts

  **Details**: Add `maxLeads: number = 50` parameter to `scrapeGoogleMaps()`. Three integration points (per research.md R5):
  1. **Scroll loop**: Add `if (currentCount >= maxLeads) break` to stop scrolling when enough cards are loaded in the list
  2. **Extraction loop**: `const cardsToExtract = Math.min(totalCards, maxLeads)` to limit card-by-card detail extraction
  3. **Progress calculation**: Use `cardsToExtract` as denominator: `30 + ((i + 1) / cardsToExtract) * 65`

  Ensure graceful completion when fewer results exist than the target.

- [X] T006 [P] [US1] Update POST /api/scrape to accept and validate maxLeads in src/app/api/scrape/route.ts

  **Details**: Parse `maxLeads` from request body (default 50). Validate: must be integer between 5 and 500, clamp or reject otherwise. Store in `jobs` table as `max_leads` column when creating the job row. Pass `maxLeads` to `scrapeGoogleMaps()` call. Per contracts/api-scrape-update.md contract.

- [X] T007 [US1] Add "Number of Leads" input and helper text to scraper dashboard in src/app/page.tsx

  **Details**: Add a number input field labeled "Number of Leads" to the search form. Attributes: `type="number"`, `min={5}`, `max={500}`, `defaultValue={50}`. Add helper text below: "Searches above ~120 leads may require sub-searches for better coverage." Include the `maxLeads` value in the POST body sent to `/api/scrape`. Update progress percentage display to use target count as denominator. Add client-side validation preventing submission outside 5-500 range.

**Checkpoint**: Users can set lead count, scraper stops at target. MVP is fully functional.

---

## Phase 5: User Story 2 - Send WhatsApp Messages to Leads (Priority: P2)

**Goal**: Dedicated outreach dashboard with message editor, job selector, lead cards with send/skip/noWA actions, daily send counter, and filters

**Independent Test**: Navigate to outreach page, select an existing completed job, compose a message, click Send on a lead. Verify WhatsApp opens with personalized message and lead is marked as sent.

### Implementation for User Story 2

- [X] T008 [P] [US2] Create GET /api/leads endpoint in src/app/api/leads/route.ts

  **Details**: Per contracts/api-leads.md. Accept query params: `job_id` (required), `status` (optional filter), `search` (optional, partial match on name or address). Query the `leads` table filtered by `job_id`. Apply `outreach_status` filter if `status` param provided. Apply `LIKE` search on `name` and `address` if `search` param provided. Sort results by outreach status priority: pending first, then sent, skipped, nowa. Return `{ leads: [...], total: number }`. Return 400 if `job_id` missing.

- [X] T009 [P] [US2] Create PATCH /api/leads/[id]/status endpoint in src/app/api/leads/[id]/status/route.ts

  **Details**: Per contracts/api-lead-status.md. Create directory structure `src/app/api/leads/[id]/status/`. Accept `{ status }` in request body. Validate status is one of: `pending`, `sent`, `skipped`, `nowa`. Apply side effects per data-model.md state machine:
  - `sent`: SET `message_sent_at = CURRENT_TIMESTAMP`
  - `nowa`: SET `has_whatsapp = 0`
  - `skipped`: no side effects
  - `pending` (undo): SET `message_sent_at = NULL`, `has_whatsapp = NULL`

  Return updated lead row. Return 400 for invalid status, 404 if lead not found.

- [X] T010 [P] [US2] Create GET /api/outreach/stats endpoint in src/app/api/outreach/stats/route.ts

  **Details**: Per contracts/api-outreach-stats.md. Accept `job_id` query param (required). Query: `SELECT outreach_status, COUNT(*) as count FROM leads WHERE job_id = ? GROUP BY outreach_status`. Return `{ total, sent, pending, skipped, nowa }` with missing statuses defaulting to 0. Return 400 if `job_id` missing.

- [X] T011 [US2] Create outreach dashboard page layout with job selector and message editor in src/app/outreach/page.tsx

  **Details**: Create `src/app/outreach/` directory. Build a `'use client'` page component. Two-column layout: narrower left sidebar (message editor) + wider right area (leads list).

  **Left sidebar - Message editor**:
  - `<textarea>` with `dir="rtl"` for Arabic text. Load default template from localStorage key `outreach_message_template` (or use Arabic default from data-model.md). Save to localStorage on change.
  - Support `{name}` and `{business}` placeholders (display as info text).

  **Left sidebar - Job selector**:
  - Dropdown listing completed jobs. Fetch from existing `/api/jobs`. Format: "{query} in {location} - {total_results} leads - {date}". On selection, fetch leads via `GET /api/leads?job_id=X`.

  **Right area - Lead cards**:
  - Render each lead as a card: business name, phone, neighborhood/city (from address), rating, review_count, and action buttons.
  - Cards for leads without phone: visually distinct, Send button disabled.

  **Right area - Summary stats bar**:
  - Fetch from `GET /api/outreach/stats?job_id=X`. Display: Total, Sent, Pending, Skipped, No WA counts.

- [X] T012 [US2] Add send/skip/noWA actions, daily counter, and clipboard logic to outreach page in src/app/outreach/page.tsx

  **Details**: Build on T011's page structure.

  **Action buttons on each lead card**:
  - **Send**: Replace `{name}` and `{business}` in template, open `https://wa.me/{phone}?text={encodedMessage}` in new tab (per research.md R2), copy message to clipboard as fallback, call `PATCH /api/leads/[id]/status` with `sent`, increment daily counter. Disable for leads without phone.
  - **No WhatsApp**: Call PATCH with `nowa`, gray out card, show undo button.
  - **Skip**: Call PATCH with `skipped`, show undo button.
  - **Undo** (for skipped/nowa): Call PATCH with `pending`, restore card.
  - Sent leads: Show green "Sent" badge instead of action buttons.

  **Daily send counter** (per research.md R3):
  - Two localStorage keys: `whatsapp_daily_sent` (count), `whatsapp_daily_date` (YYYY-MM-DD).
  - Auto-reset when date changes. Display "X / 40" counter.
  - Warning banner at 30 sends. Persistent warning at 40 sends (warn-only, buttons stay functional).
  - Manual "Reset Counter" button.
  - Read fresh before each increment (multi-tab safe).

- [X] T013 [US2] Add status filters, search input, and filter logic to outreach page in src/app/outreach/page.tsx

  **Details**: Build on T011/T012's page.

  **Filter buttons**: All | Pending | Sent | Skipped | No WhatsApp. Filter by passing `status` param to `GET /api/leads` or client-side filtering. Active filter visually highlighted.

  **Search input**: Text input that filters leads by name or address. Pass as `search` param to API or filter client-side.

  **State management**: Use separate `useState` hooks (per research.md R7): `selectedJobId`, `leads`, `stats`, `filterStatus`, `searchTerm`, `messageTemplate`, `dailyCount`. Refetch stats after each status change.

**Checkpoint**: Full outreach workflow operational. Users can send WhatsApp messages, track status, filter leads.

---

## Phase 6: User Story 3 - View and Update Outreach Status in Lead Table (Priority: P3)

**Goal**: WhatsApp quick-links and status badges in the existing scraper dashboard results table

**Independent Test**: View a job's results table on the dashboard. Verify WA links and status badges appear. Click a status badge to change status and confirm persistence.

**Depends on**: T009 (PATCH endpoint from US2)

### Implementation for User Story 3

- [X] T014 [US3] Add WhatsApp column and outreach status column to results table in src/app/page.tsx

  **Details**: Modify the existing results table in the scraper dashboard:

  **WhatsApp column**:
  - For leads with phone: green WhatsApp icon/button linking to `https://wa.me/{phone}` (no pre-filled message, per spec). Opens in new tab.
  - For leads without phone: gray dash.

  **Status column**:
  - Color-coded badge: gray=pending, green=sent, yellow=skipped, red=noWA.
  - Clickable: opens a dropdown or cycles through statuses on click.
  - On change: call `PATCH /api/leads/[id]/status` and update badge immediately.

  Add both columns to the table header and each row. Fetch outreach data from existing lead data (outreach_status field should already be in the response from the existing API).

**Checkpoint**: Dashboard results table shows WA links and status badges. Status can be changed inline.

---

## Phase 7: User Story 5 - Export Outreach Progress (Priority: P3)

**Goal**: Export leads with outreach status to spreadsheet from outreach page

**Independent Test**: Click "Export Progress" on outreach page, open downloaded file, verify outreach columns present.

### Implementation for User Story 5

- [X] T015 [P] [US5] Add outreach status columns to Excel export in src/lib/excel.ts

  **Details**: Modify the Excel workbook generation to include three new columns:
  - "Outreach Status" — from `outreach_status` field (pending/sent/skipped/nowa)
  - "Has WhatsApp" — from `has_whatsapp` field (Yes/No/Unknown)
  - "Message Sent At" — from `message_sent_at` field (datetime or empty)

  Add columns after existing columns. Format datetime values readably. This change automatically applies to existing export functionality.

- [X] T016 [US5] Add "Export Progress" button to outreach page in src/app/outreach/page.tsx

  **Details**: Add an "Export Progress" button visible when a job is selected on the outreach page. On click, trigger download via the existing export API endpoint (`GET /api/export/{jobId}`). The export will automatically include outreach columns from T015. Place button near the job selector or stats bar for easy access.

**Checkpoint**: Exported spreadsheet includes all lead data plus outreach status columns.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Validation and performance checks

- [X] T017 Run quickstart.md walkthrough validation end-to-end
- [X] T018 Verify SC-007: outreach page loads and displays leads within 2 seconds for 500-lead jobs

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 (types must exist first)
- **US4 Navigation (Phase 3)**: Depends on Phase 2 - can proceed independently of other stories
- **US1 Lead Count (Phase 4)**: Depends on Phase 2 - independent of US4
- **US2 Outreach (Phase 5)**: Depends on Phase 2 and Phase 3 (needs navigation to access outreach page)
- **US3 Lead Table (Phase 6)**: Depends on Phase 2 and T009 (PATCH endpoint from US2)
- **US5 Export (Phase 7)**: T015 depends on Phase 2 only; T016 depends on T011 (outreach page exists)
- **Polish (Phase 8)**: Depends on all user stories being complete

### User Story Dependencies

- **US4 (P1)**: Can start after Foundational - no dependencies on other stories
- **US1 (P1)**: Can start after Foundational - no dependencies on other stories
- **US2 (P2)**: Can start after Foundational + US4 (needs navigation). Independent of US1.
- **US3 (P3)**: Depends on T009 from US2 (needs PATCH endpoint for inline status changes)
- **US5 (P3)**: T015 is independent (modifies excel.ts). T016 depends on outreach page (T011 from US2)

### Within Each User Story

- API routes before pages that consume them
- Core functionality before filters/search/polish
- Each story independently testable at its checkpoint

### Parallel Opportunities

- **Phase 3**: T003 can run standalone (Nav component in new file)
- **Phase 4**: T005 and T006 in parallel (different files: scraper.ts vs route.ts)
- **Phase 5**: T008, T009, T010 all in parallel (three different API route files)
- **Phase 7**: T015 can run in parallel with US2/US3 work (different file: excel.ts)
- **Cross-phase**: US4 and US1 can run in parallel after Phase 2 (no shared files)

---

## Parallel Example: User Story 2

```bash
# Launch all API routes in parallel (3 different files):
Task T008: "Create GET /api/leads endpoint in src/app/api/leads/route.ts"
Task T009: "Create PATCH /api/leads/[id]/status endpoint in src/app/api/leads/[id]/status/route.ts"
Task T010: "Create GET /api/outreach/stats endpoint in src/app/api/outreach/stats/route.ts"

# Then sequentially build the page (single file, depends on API routes):
Task T011: "Create outreach page layout with job selector and message editor"
Task T012: "Add send/skip/noWA actions, daily counter, clipboard logic"
Task T013: "Add status filters, search, summary stats"
```

---

## Implementation Strategy

### MVP First (US4 + US1 Only)

1. Complete Phase 1: Setup (types)
2. Complete Phase 2: Foundational (DB schema)
3. Complete Phase 3: US4 Navigation
4. Complete Phase 4: US1 Lead Count Control
5. **STOP and VALIDATE**: Scrape with target lead count, verify navigation works
6. Deploy/demo if ready - users immediately get volume control

### Incremental Delivery

1. Setup + Foundational -> Foundation ready
2. Add US4 (Navigation) -> Nav between pages works
3. Add US1 (Lead Count) -> Test independently -> Deploy/Demo (MVP!)
4. Add US2 (Outreach Dashboard) -> Test independently -> Deploy/Demo
5. Add US3 (Lead Table Enhancements) -> Test independently -> Deploy/Demo
6. Add US5 (Export Progress) -> Test independently -> Deploy/Demo
7. Each story adds value without breaking previous stories

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks in same phase
- [Story] label maps task to specific user story for traceability
- No test tasks generated (spec specifies manual testing only)
- localStorage keys: `whatsapp_daily_sent`, `whatsapp_daily_date`, `outreach_message_template`
- Phone numbers passed as-is to wa.me URLs (per spec clarification)
- Daily limit is warn-only (40 sends), not a hard block
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
