# Using Claude Code on Meeting Mode

This doc is for whoever is sitting at the terminal running `claude`. It gives you the exact priming prompt to drop in at the start of a fresh session, plus a per-phase task template that keeps the model on the rails.

Without this priming, every new session starts cold and you spend the first 30 minutes re-explaining context. Don't do that.

---

## How to start a new session

From the repo root:

```bash
cd ~/dao-platform
claude
```

Then paste the priming block below into your first message, **before** asking it to do any work.

---

## Priming prompt (paste this first)

> I'm working on **Meeting Mode**, a feature-complete extension to the FWTX DAO platform. Before doing anything, read these files in order and tell me when you're done:
>
> 1. `CLAUDE.md` — repo conventions, path aliases, auth patterns, service/repository structure
> 2. `docs/meeting-mode/README.md` — what Meeting Mode is and why
> 3. `docs/meeting-mode/SPEC.md` — full technical spec, data model, all five phases with acceptance criteria
> 4. `docs/meeting-mode/ROADMAP.md` — current status, which phase we're on
> 5. `docs/meeting-mode/OPEN_QUESTIONS.md` — unresolved decisions
>
> Then look at the existing `src/features/` modules (forum, meeting-notes, projects) and confirm you understand the established service/repository pattern. Do not write any code yet. When you've read all that, tell me what phase we're on and what the next concrete task is.

That's it. The model will read those files, internalize the design, and come back with a proposal. You confirm or correct, then it builds.

---

## Working agreements

These are non-negotiable for any Claude Code session on this feature. Put them in your priming prompt if you're worried the model will drift.

- **Follow `CLAUDE.md` exactly.** Path aliases (`@features/*`, `@core/*`, `@shared/*`), `useAuthReady()` on every authenticated query, `ActionResult<T>` on every mutation, `requireAuth()` / `requireAdmin()` in server actions. No reinventing.
- **Use the `forum` feature as the reference module.** When in doubt about file layout, naming, or pattern, mirror what forum does.
- **No new architectural patterns.** If a task seems to require one, that's a signal to stop and check with the human, not invent.
- **Always use `bun`, never `npm` or `yarn`.** `bun install`, `bun run db:push`, `bun dev`.
- **Schema changes go through Drizzle.** Edit `src/core/database/schema.ts`, run `bun run db:generate`, review the generated SQL, then `bun run db:push` against a local branch first.
- **Migrations must be safe for production data.** Every new column needs a default that makes existing rows valid.
- **Acceptance criteria from SPEC.md are the contract.** When the phase's acceptance criteria all pass, the phase is done. Not before, not "good enough."
- **Commit after every working sub-deliverable.** Not at the end of the phase. Smaller commits make rollback cheap.

---

## Per-phase task template

When starting work on a phase, paste this template into the session after the priming. Fill in the bracketed parts.

> We're starting **Phase [N]**: [name from SPEC.md].
>
> Read `docs/meeting-mode/SPEC.md` section "Phase [N]" carefully. The deliverables and acceptance criteria there are the contract.
>
> Propose a task breakdown — 4 to 8 concrete tasks, each one a separate commit, each one with a single clear test. Don't write code yet. After I approve the breakdown, work through tasks one at a time. After each task:
>
> 1. Run `bun run lint`
> 2. Run the relevant smoke test
> 3. Commit with a clear message
> 4. Tell me which task is next and wait for my go-ahead
>
> Risks called out in SPEC.md for this phase are required reading. Don't paper over them.

---

## Phase-by-phase starting points

If you want even more specific guidance per phase, here's the opening move for each.

### Phase 1 — Live session state

> Start with the schema migration. Add the eight new columns to `meeting_notes` (see SPEC §3.1) and create the `meeting_attendees` table (see SPEC §3.2). Use `text` for `status` with a CHECK constraint, not a Postgres enum — the existing schema doesn't use enums. Defaults: `status = 'closed'`, `recording_consent = '{"recorded": false, "consented_user_ids": [], "opted_out_user_ids": []}'::jsonb`. Run `bun run db:generate`, show me the generated SQL, then `bun run db:push` against my local. Then build the empty feature module skeleton at `src/features/meetings/`.

### Phase 2 — Audio + Whisper

> Build the `/api/transcribe` route first, in isolation. Don't touch the UI yet. The route accepts FormData with an audio Blob and a meeting_id, validates the Chair's session via `requireAuth()` plus RBAC, forwards to OpenAI Whisper, appends the returned text to `meeting_notes.transcript_text`, and returns the chunk. I'll test it with a `curl` command and a sample webm file before we move on. Add `OPENAI_API_KEY` to the env template.

### Phase 3 — QR check-in

> Start with the check-in landing page at `/meeting/[id]/checkin?token=...`. Use the existing Privy auth flow — if the visitor isn't logged in, the Privy modal handles it. On successful auth, validate the token against the meeting's `qr_token`, verify `status='live'`, create the `meeting_attendees` row, call `activitiesService.trackActivity`. Then build the QR display in the Chair's live view. Use `qrcode.react` (already a candidate, verify it works with React 19 — if not, swap to `qrcode` and render to a canvas).

### Phase 4 — Agenda agent

> Build the context builder in `agenda.service.ts` first, as a pure function: given a `meeting_id`, return the structured input the prompt will consume. Test it standalone before touching Claude. Then add the Anthropic API call with `claude-sonnet-4-6`. Validate the response against a Zod schema. Reject and retry once if the agent cites a `forum_post_id` or `project_id` not in the input.

### Phase 5 — Motion drafting + ballot

> **First, confirm the Vocdoni AGPL question has been resolved.** If it hasn't, the ballot port abstracts the implementation — build it but plug Snapshot in as the v1 implementation. Either way, start with `motions.service.ts` and the Claude call, save candidate motions to `meeting_motions`, build the Chair approval UI. Don't touch the ballot publish step until the motion review flow is solid.

---

## Common pitfalls

Things that have bitten previous Claude Code sessions on this codebase. Watch for them.

- **Privy DID vs DB user.id.** `usePrivy().user.id` is the Privy DID. `requireAuth().user.id` is the DB UUID. Never compare them directly. Always look up via `getOrCreateUser(privyDid)` if you have a DID and need the DB id.
- **`useAuthReady()` is required.** Every `useQuery` hook must have `enabled: authReady`. Forgetting this causes queries to fire before Privy is initialized and you get spurious 401s.
- **`ActionResult<T>` not raw throws.** Server action mutations return `actionSuccess({...})` or `actionError(err)`. They never throw. Consumers check `result.success` before reading `result.data`.
- **Path aliases over relative imports.** `@features/meetings` not `../../features/meetings`. ESLint will complain; honor it.
- **Drizzle schema is in `src/core/database/schema.ts`.** Not `src/db/`. The `src/db/` directory was removed in the refactor — old imports still work as legacy compatibility but new code must use the new aliases.
- **`bun` not `npm`.** Always. The `package.json` has `npm >= 9.0.0` as an engine constraint, but the lockfile and conventions assume bun.

---

## When to stop and ask the human

Claude Code is good at executing well-scoped tasks. It is bad at judgment calls. Stop and ask the human if:

- A task requires a new top-level dependency. (Adding `qrcode.react` is fine; adding a new auth library is not.)
- The spec is ambiguous or contradicts itself.
- An acceptance criterion can't be met without changing the spec.
- A migration would require backfilling existing data.
- A new pattern or abstraction seems necessary.
- The OPEN_QUESTIONS.md list has an unresolved item blocking the task.

The human is fine being interrupted. The human is not fine discovering a week later that the model invented a new pattern because it didn't want to ask.
