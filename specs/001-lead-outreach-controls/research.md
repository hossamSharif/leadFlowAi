# Research: Lead Outreach Controls

**Feature**: 001-lead-outreach-controls
**Date**: 2026-03-04

## Research Tasks

### R1: SQLite ALTER TABLE Safe Migration Pattern

**Decision**: Use individual `ALTER TABLE ... ADD COLUMN` statements wrapped in try-catch blocks inside `getDB()`, placed after `CREATE TABLE IF NOT EXISTS` statements.

**Rationale**: SQLite does not support `IF NOT EXISTS` for `ADD COLUMN`. The try-catch pattern safely handles both fresh installs (columns already in CREATE TABLE) and upgrades (columns missing from existing table). The `CREATE TABLE IF NOT EXISTS` must include all new columns so fresh installs get the full schema.

**Alternatives considered**:
- Migration framework (knex, drizzle) — rejected per no-new-dependencies constraint
- Version table tracking — over-engineering for a single-user local app
- DROP + recreate table — would lose existing data

**Implementation pattern**:
```typescript
// After CREATE TABLE IF NOT EXISTS (which includes new columns):
const alterations = [
  "ALTER TABLE jobs ADD COLUMN max_leads INTEGER DEFAULT 50",
  "ALTER TABLE leads ADD COLUMN outreach_status TEXT DEFAULT 'pending'",
  "ALTER TABLE leads ADD COLUMN has_whatsapp BOOLEAN DEFAULT NULL",
  "ALTER TABLE leads ADD COLUMN message_sent_at DATETIME DEFAULT NULL",
];
for (const sql of alterations) {
  try { db.exec(sql); } catch (e) { /* column already exists */ }
}
```

### R2: WhatsApp wa.me URL Format

**Decision**: Use `https://wa.me/{phone}?text={encodedMessage}` for outreach sends, `https://wa.me/{phone}` for dashboard quick-links.

**Rationale**: The `wa.me` shortlink is the official WhatsApp Click to Chat URL format. It works across platforms (desktop/mobile), opens WhatsApp with the message pre-filled, and does not require the contact to be saved.

**Alternatives considered**:
- `whatsapp://send?phone=` — not universally supported, deprecated
- WhatsApp Business API — out of scope, requires business account + approval

**Phone number handling**: Per spec clarification, phone numbers are passed as-is from scrape data. The wa.me service handles formatting internally. No `cleanPhone()` utility needed contrary to planPromt.md suggestion — spec explicitly says "as-is".

### R3: localStorage Daily Counter Pattern

**Decision**: Use two localStorage keys: `whatsapp_daily_sent` (number) and `whatsapp_daily_date` (YYYY-MM-DD string). Read fresh before each increment to handle multi-tab scenarios.

**Rationale**: localStorage is synchronous, shared across same-origin tabs, and persists across browser sessions. Reading fresh before each write prevents stale counts when multiple tabs are open.

**Pattern**:
```typescript
function getDailyCount(): number {
  const today = new Date().toISOString().split('T')[0];
  const storedDate = localStorage.getItem('whatsapp_daily_date');
  if (storedDate !== today) {
    localStorage.setItem('whatsapp_daily_date', today);
    localStorage.setItem('whatsapp_daily_sent', '0');
    return 0;
  }
  return parseInt(localStorage.getItem('whatsapp_daily_sent') || '0', 10);
}

function incrementDailyCount(): number {
  const count = getDailyCount() + 1;
  localStorage.setItem('whatsapp_daily_sent', count.toString());
  return count;
}
```

**Alternatives considered**:
- Server-side counter in DB — over-engineering for single-user, and couples counter to backend
- sessionStorage — doesn't persist across tabs or page reloads
- Cookie — unnecessary complexity, limited size

### R4: Outreach Status State Machine

**Decision**: Four states with controlled transitions and side effects:

```
pending → sent    (sets message_sent_at = CURRENT_TIMESTAMP)
pending → skipped (no side effects)
pending → nowa    (sets has_whatsapp = 0)
sent    → pending (clears message_sent_at, sets has_whatsapp = NULL) [undo]
skipped → pending (no side effects) [undo]
nowa    → pending (sets has_whatsapp = NULL) [undo]
```

**Rationale**: Matches spec requirements. All transitions go through a single PATCH endpoint. Side effects are documented and predictable.

**Alternatives considered**:
- Separate undo endpoint — unnecessary complexity, same PATCH with status='pending' suffices
- Soft-delete model — over-engineering, simple status field is sufficient

### R5: Scraper maxLeads Integration Points

**Decision**: Three integration points in `scrapeGoogleMaps()`:

1. **Scroll loop**: Add `if (currentCount >= maxLeads) break` — stops unnecessary scrolling when enough cards are loaded
2. **Extraction loop**: `const cardsToExtract = Math.min(totalCards, maxLeads)` — limits card-by-card detail extraction
3. **Progress calculation**: Use `cardsToExtract` as denominator for percentage: `30 + ((i + 1) / cardsToExtract) * 65`

**Rationale**: Minimal changes to existing scroll+extract architecture. Scroll early-exit saves time. Extraction limit prevents opening unnecessary detail pages (each takes 2-8 seconds).

**Alternatives considered**:
- Pass maxLeads to scroll config only — would still extract all cards, wasting time
- New scraper function — unnecessary, parameter addition is cleaner

### R6: Next.js App Router Dynamic Route for Lead Status

**Decision**: Use `src/app/api/leads/[id]/status/route.ts` with PATCH method.

**Rationale**: Follows Next.js App Router conventions. The `[id]` folder creates a dynamic segment. The `status` subfolder scopes the endpoint semantically. Access via `PATCH /api/leads/123/status`.

**Implementation**:
```typescript
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const { status } = await req.json();
  // validate, update DB, return updated lead
}
```

### R7: Outreach Page State Management

**Decision**: Single-file component with separate `useState` hooks for each concern. No state management library.

**State breakdown**:
- `selectedJobId` — job selector
- `leads` — fetched leads array
- `stats` — aggregated counts
- `filterStatus` — current filter ('all' | OutreachStatus)
- `searchTerm` — search input
- `messageTemplate` — textarea content (synced with localStorage)
- `dailyCount` — read from localStorage

**Rationale**: Follows existing `page.tsx` pattern. ~6-8 useState hooks is manageable for a single page. Premature abstraction (context, reducers) would violate simplicity constraints.

**Alternatives considered**:
- useReducer — marginal benefit for this state shape
- React Context — only one page consumes this state
- External state library — prohibited by no-new-dependencies constraint
