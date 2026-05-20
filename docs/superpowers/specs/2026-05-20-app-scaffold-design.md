# Design: Meeting Mode App Scaffold

**Date:** 2026-05-20
**Status:** Approved

## Goal

Scaffold a standalone Next.js prototype in this repo that implements Phase 1 of the Meeting Mode spec and is structured for clean extraction into `FWTX-DAO/dao-platform`.

## Decisions

- **Stack:** Next.js 15 App Router, TypeScript, Tailwind, Drizzle ORM, Supabase Postgres, Privy auth, React Query, Bun. Matches dao-platform exactly.
- **Database:** Supabase cloud project. Drizzle connects via connection string. All four tables from SPEC §3 created upfront in one migration to avoid per-phase migration churn.
- **Repo structure:** Feature module at `src/features/meetings/` following the service/repository/types pattern. Path aliases (`@features/*`, `@core/*`, `@shared/*`) mirror dao-platform.
- **Scope:** Phase 1 deliverables — live session state, manual transcript with auto-save, status badges on meeting list, Chair-gated RBAC.

## Architecture

```
meeting-mode/
├── src/
│   ├── app/
│   │   ├── (platform)/
│   │   │   ├── layout.tsx              — Privy provider, React Query
│   │   │   ├── meeting-notes/
│   │   │   │   └── page.tsx            — list with status badges + Join button
│   │   │   └── meeting/
│   │   │       └── [id]/
│   │   │           ├── live/page.tsx   — three-state Chair view
│   │   │           └── page.tsx        — meeting detail (read-only)
│   │   ├── api/
│   │   │   └── meetings/
│   │   │       ├── start/route.ts
│   │   │       └── end/route.ts
│   │   ├── _actions/
│   │   │   └── meetings.ts            — server actions (create, start, end, appendTranscript)
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── features/
│   │   └── meetings/
│   │       ├── services/
│   │       │   └── meetings.service.ts
│   │       ├── repository/
│   │       │   └── meetings.repository.ts
│   │       └── types/
│   │           └── meeting.types.ts
│   ├── core/
│   │   ├── database/
│   │   │   ├── schema.ts              — Drizzle schema (all four tables)
│   │   │   └── index.ts               — drizzle client singleton
│   │   ├── auth/
│   │   │   └── index.ts               — requireAuth, requireChair helpers
│   │   └── rbac/
│   │       └── index.ts               — role constants + checker
│   └── shared/
│       ├── hooks/
│       │   ├── useAuthReady.ts
│       │   └── useLiveMeeting.ts
│       └── lib/
│           └── action-result.ts        — actionSuccess / actionError
├── drizzle.config.ts
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── package.json
└── .env.example
```

## Database schema (all four tables, one migration)

Four tables from SPEC §3, created upfront:

1. **`meeting_notes`** — existing table structure plus eight new columns: `status`, `scheduled_at`, `started_at`, `ended_at`, `qr_token`, `transcript_text`, `audio_cid`, `recording_consent`. Defaults chosen so the table works without backfill.
2. **`meeting_attendees`** — new table. Replaces comma-separated attendees text for live sessions.
3. **`meeting_agendas`** — new table. Agent-drafted agendas with revision history and Chair approval.
4. **`meeting_motions`** — new table. Candidate motions with status progression `draft → chair_approved → published → voted`.

## Phase 1 deliverables

From SPEC §5 Phase 1:

1. Schema migration (all four tables)
2. Feature module skeleton: `src/features/meetings/` with service, repository, types
3. Server actions: `createScheduledMeeting`, `startMeeting`, `endMeeting`, `appendToTranscript`
4. Page: `/meeting/[id]/live` with three states (scheduled, live, closed)
5. Live transcript textarea with 5-second debounced auto-save
6. `/meeting-notes` list with status badges and Join button for live meetings
7. RBAC: Chair role gates start/end meeting actions

## Implementation sequence

1. `bunx create-next-app` — App Router, Tailwind, TypeScript, src directory
2. Install dependencies: drizzle-orm, drizzle-kit, @privy-io/react-auth, @tanstack/react-query, postgres
3. Configure path aliases in tsconfig.json
4. Wire Drizzle to Supabase (connection string in `.env`)
5. Write full schema in `src/core/database/schema.ts`
6. Run migration via `drizzle-kit push`
7. Create feature module skeleton (services, repository, types — empty shells that compile)
8. Build auth + RBAC helpers
9. Build server actions
10. Build hooks
11. Build routes and pages
12. Smoke test Phase 1 flow

## Constraints

- `bun` everywhere, never npm or yarn
- Path aliases over relative imports
- `ActionResult<T>` pattern on all server actions
- `useAuthReady()` guard on all authenticated queries
- Schema columns have safe defaults for production compatibility
- No new architectural patterns beyond what dao-platform uses
