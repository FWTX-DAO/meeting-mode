# CLAUDE.md addendum — Meeting Mode

This snippet should be appended to the existing root-level `CLAUDE.md` so any new Claude Code session discovers Meeting Mode without needing to be told it exists.

Drop it under the existing "Architecture" or "Project Overview" section.

---

```markdown
## Meeting Mode

Meeting Mode is an in-progress feature-complete extension that adds live meeting recording, AI-drafted agendas, and Robert's Rules motion publication to the platform. It extends — does not replace — the existing `meeting_notes` table.

**Before working on anything in `src/features/meetings/` or `src/app/(platform)/meeting/`, read `docs/meeting-mode/` in this order:**

1. `docs/meeting-mode/README.md` — what it is
2. `docs/meeting-mode/SPEC.md` — the technical contract
3. `docs/meeting-mode/ROADMAP.md` — current phase and status
4. `docs/meeting-mode/CLAUDE_CODE_SESSION.md` — how to run a Claude Code session on this feature
5. `docs/meeting-mode/OPEN_QUESTIONS.md` — unresolved decisions

The SPEC.md acceptance criteria are the contract. Phases are sequential except Phase 4 (agenda agent) which can build in parallel with Phases 2 and 3.

Reference module: `src/features/forum/` for the service/repository pattern, and existing `meeting_notes` server actions in `src/app/_actions/meeting-notes.ts`.
```
