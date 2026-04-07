# Implementation Plan: Lead Outreach Controls

**Branch**: `001-lead-outreach-controls` | **Date**: 2026-03-04 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-lead-outreach-controls/spec.md`

## Summary

Add user-controlled lead count (5–500) to the scraper, a dedicated WhatsApp outreach dashboard with per-lead status tracking and daily send counter, lead table enhancements (WA column + status badges), and export with outreach data. All built on existing Next.js 14 + better-sqlite3 + Playwright stack with zero new dependencies.

## Technical Context

**Language/Version**: TypeScript 5.7 on Next.js 14.2 (App Router), React 18.3, Node.js
**Primary Dependencies**: next, react, better-sqlite3, exceljs, playwright, uuid, tailwindcss
**Storage**: SQLite via better-sqlite3 (file: `data/leads.db`, WAL mode). Client-side: localStorage
**Testing**: Manual testing (no test framework in project). Verify via `npm run dev` + browser
**Target Platform**: Local desktop web app (single-user, no auth)
**Project Type**: Web application (Next.js fullstack — server API routes + React client)
**Performance Goals**: Outreach page loads ≤2s for 500 leads (SC-007)
**Constraints**: No new dependencies. No breaking changes to existing scrape/export flow. Single-file outreach page (no premature abstraction). localStorage for daily counter + message template
**Scale/Scope**: Single-user local tool, up to 500 leads per job, ~40 sends/day guideline

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

**No constitution defined for this project.** Constitution check is N/A. Proceeding with constraints from the spec and planPromt.md:

| Constraint | Source | Status |
|---|---|---|
| No new dependencies | planPromt.md §6 | PASS — all work uses existing packages |
| No breaking changes | planPromt.md §1 | PASS — additive schema changes, existing APIs untouched |
| Follow existing patterns | planPromt.md §4 | PASS — NextRequest/NextResponse, getDB(), 'use client' |
| Tailwind only, dark theme | planPromt.md §5 | PASS — all UI uses existing tokens |
| ALTER TABLE with try-catch | planPromt.md §2 | PASS — safe migration pattern |
| localStorage for client state | planPromt.md §7 | PASS — daily counter + template |

## Project Structure

### Documentation (this feature)

```text
specs/001-lead-outreach-controls/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output (API contracts)
└── tasks.md             # Phase 2 output (via /speckit.tasks)
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── globals.css                          # existing (no changes)
│   ├── layout.tsx                           # MODIFY: add Nav component
│   ├── page.tsx                             # MODIFY: maxLeads input, WA column, status column
│   ├── outreach/
│   │   └── page.tsx                         # CREATE: outreach dashboard
│   └── api/
│       ├── scrape/route.ts                  # MODIFY: accept maxLeads
│       ├── jobs/route.ts                    # existing (no changes)
│       ├── jobs/[id]/route.ts               # existing (no changes)
│       ├── progress/[id]/route.ts           # existing (no changes)
│       ├── export/[id]/route.ts             # existing (no changes)
│       ├── leads/
│       │   ├── route.ts                     # CREATE: GET filtered leads
│       │   └── [id]/
│       │       └── status/
│       │           └── route.ts             # CREATE: PATCH outreach status
│       └── outreach/
│           └── stats/
│               └── route.ts                 # CREATE: GET outreach stats
├── components/
│   └── Nav.tsx                              # CREATE: navigation component
└── lib/
    ├── db.ts                                # MODIFY: add columns via ALTER TABLE
    ├── types.ts                             # MODIFY: add outreach types
    ├── scraper.ts                           # MODIFY: maxLeads parameter
    └── excel.ts                             # MODIFY: add outreach columns
```

**Structure Decision**: Follows existing Next.js App Router layout. New `src/components/` directory for shared components (Nav). New API route directories follow Next.js conventions with dynamic `[id]` segments. Outreach page at `src/app/outreach/page.tsx` for `/outreach` route.

## Complexity Tracking

No constitution violations to justify — all changes follow existing patterns and constraints.
