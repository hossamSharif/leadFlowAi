# Data Model: Lead Outreach Controls

**Feature**: 001-lead-outreach-controls
**Date**: 2026-03-04

## Entity Changes

### Job (modified)

**Table**: `jobs`

| Field | Type | Default | New? | Notes |
|-------|------|---------|------|-------|
| id | TEXT PRIMARY KEY | — | existing | UUID |
| query | TEXT NOT NULL | — | existing | Search query |
| location | TEXT NOT NULL | — | existing | Search location |
| status | TEXT | 'pending' | existing | 'pending' \| 'scraping' \| 'completed' \| 'failed' |
| total_results | INTEGER | 0 | existing | Actual results count |
| progress | INTEGER | 0 | existing | 0-100 percentage |
| progress_status | TEXT | '' | existing | Human-readable status text |
| **max_leads** | **INTEGER** | **50** | **NEW** | Target lead count (5-500) |
| created_at | DATETIME | CURRENT_TIMESTAMP | existing | |
| completed_at | DATETIME | NULL | existing | |

**TypeScript interface addition**:
```typescript
interface Job {
  // ... existing fields ...
  max_leads?: number;  // optional for backward compat with existing jobs
}
```

### Lead (modified)

**Table**: `leads`

| Field | Type | Default | New? | Notes |
|-------|------|---------|------|-------|
| id | INTEGER PRIMARY KEY | AUTOINCREMENT | existing | |
| job_id | TEXT NOT NULL | — | existing | FK → jobs.id |
| name | TEXT | NULL | existing | Business name |
| address | TEXT | NULL | existing | Full address |
| phone | TEXT | NULL | existing | Phone (as scraped) |
| website | TEXT | NULL | existing | Website URL |
| email | TEXT | NULL | existing | Email address |
| rating | REAL | NULL | existing | Star rating |
| review_count | INTEGER | NULL | existing | Number of reviews |
| category | TEXT | NULL | existing | Business category |
| latitude | REAL | NULL | existing | |
| longitude | REAL | NULL | existing | |
| google_maps_url | TEXT | NULL | existing | |
| place_id | TEXT | NULL | existing | |
| opening_hours | TEXT | NULL | existing | JSON or text |
| scraped_at | DATETIME | CURRENT_TIMESTAMP | existing | |
| **outreach_status** | **TEXT** | **'pending'** | **NEW** | 'pending' \| 'sent' \| 'skipped' \| 'nowa' |
| **has_whatsapp** | **BOOLEAN** | **NULL** | **NEW** | NULL=unknown, 0=no, 1=yes |
| **message_sent_at** | **DATETIME** | **NULL** | **NEW** | Timestamp when message was sent |

**TypeScript interface addition**:
```typescript
export type OutreachStatus = 'pending' | 'sent' | 'skipped' | 'nowa';

interface Lead {
  // ... existing fields ...
  outreach_status?: OutreachStatus;
  has_whatsapp?: boolean | null;
  message_sent_at?: string | null;
}
```

### Daily Send Counter (client-side only)

**Storage**: localStorage (not in database)

| Key | Type | Notes |
|-----|------|-------|
| `whatsapp_daily_sent` | string (number) | Current day's send count |
| `whatsapp_daily_date` | string (YYYY-MM-DD) | Date for auto-reset |

**Reset behavior**: When `whatsapp_daily_date !== today`, both keys are reset.

### Message Template (client-side only)

**Storage**: localStorage (not in database)

| Key | Type | Notes |
|-----|------|-------|
| `outreach_message_template` | string | User's message with `{name}` and `{business}` placeholders |

**Default value** (Arabic):
```
مرحبا {name} 👋

أنا [اسمك] من [شركتك]. شفت نشاطكم {business} وحبيت أتواصل معكم.

عندنا خدمات ممكن تساعدكم في تطوير أعمالكم.

هل تحب نحدد موعد نتكلم فيه؟

شكراً لك 🙏
```

## State Transitions

### Outreach Status

```
                 ┌─────────┐
                 │ pending  │ (default)
                 └────┬────┘
                      │
         ┌────────────┼────────────┐
         ▼            ▼            ▼
    ┌─────────┐  ┌─────────┐  ┌─────────┐
    │  sent   │  │ skipped │  │  nowa   │
    └────┬────┘  └────┬────┘  └────┬────┘
         │            │            │
         └────────────┼────────────┘
                      │ (undo)
                      ▼
                 ┌─────────┐
                 │ pending  │
                 └─────────┘
```

**Side effects by transition**:

| From | To | Side Effects |
|------|----|-------------|
| pending | sent | `message_sent_at = CURRENT_TIMESTAMP` |
| pending | skipped | (none) |
| pending | nowa | `has_whatsapp = 0` |
| sent | pending | `message_sent_at = NULL`, `has_whatsapp = NULL` |
| skipped | pending | (none) |
| nowa | pending | `has_whatsapp = NULL` |

## Indexes

Existing indexes are sufficient:
- `idx_leads_job_id` — already exists, used by all outreach queries
- `idx_leads_name` — already exists, used by search

No new indexes needed. The `outreach_status` filter operates on the already job_id-filtered result set which will be ≤500 rows.

## Migration SQL

```sql
-- In getDB() after CREATE TABLE IF NOT EXISTS:
-- CREATE TABLE statements include new columns for fresh installs.
-- ALTER TABLE statements handle existing databases.

ALTER TABLE jobs ADD COLUMN max_leads INTEGER DEFAULT 50;
ALTER TABLE leads ADD COLUMN outreach_status TEXT DEFAULT 'pending';
ALTER TABLE leads ADD COLUMN has_whatsapp BOOLEAN DEFAULT NULL;
ALTER TABLE leads ADD COLUMN message_sent_at DATETIME DEFAULT NULL;
```

Each wrapped in individual try-catch (column may already exist).
