# Meeting Mode — Open Questions

Decisions the DAO still owes itself before certain phases can ship. Some are legal, some are governance, some are technical. Update this file as decisions are made — keep the historical record by striking through resolved entries rather than deleting them.

---

## 🔴 Blockers (must be resolved before the affected phase)

### Vocdoni AGPL license

**Affects:** Phase 5
**Owner:** Legal counsel + founding team
**Status:** Open

Vocdoni SDK is licensed under AGPL v3. Using it in a publicly deployed app may trigger the network copyleft clause and obligate the DAO to open-source the entire platform. The platform contains code we may not want to open-source (e.g., specific integrations, prompts).

Options:
- **(a)** Request a commercial license from Vocdoni. Cost and terms unknown until asked.
- **(b)** Open-source the full app under AGPL v3. Compatible with the 501(c)(3) mission but limits future commercial flexibility.
- **(c)** Replace the ballot layer with Snapshot + a custom Privy-derived census. Snapshot has a more permissive license. Loses Vocdoni's anonymity features but those are deferred from v1 anyway.

**Recommendation:** Pursue (a) and (c) in parallel. If (a) is reasonable, take it; otherwise ship (c). The motion publication interface in Phase 5 is abstracted behind a `Ballot` port specifically so the implementation can be swapped without touching the motion drafting agent.

**Required action:** Ask counsel by [date]. Resolve before Phase 5 begins.

---

## 🟡 Should-be-resolved (recommended before the affected phase, but workable)

### Initial Safe multisig signers

**Affects:** Phase 5 (treasury motions specifically)
**Owner:** Founding team
**Status:** Open

Five named individuals with hardware wallets (Ledger or Trezor per the constitution cybersecurity guidelines). Cannot be the same person twice. Once chosen, deploy a 3-of-5 Safe on Base.

**Required action:** Founding team meeting. Resolve before Phase 5's treasury-execution sub-step.

---

### Dollar threshold for full member vote vs. officer approval

**Affects:** Phase 5 motion drafting
**Owner:** Full membership vote to ratify
**Status:** Recommendation on the table, not ratified

The constitution's Article 4 defers day-to-day decisions to leadership. Above some dollar threshold, a full member vote is required. The April spec proposed **$500 USDC**. The agent's motion drafter uses this number to decide whether a transaction belongs in `type=main_motion` or `type=treasury_release`.

**Recommendation:** $500. Defensible, round, low enough to keep meaningful treasury activity in member view.

**Required action:** Ratify by member vote (could be the first real motion the system handles, fittingly).

---

### Recording archive default: on or off?

**Affects:** Phase 2 default behavior
**Owner:** Chair
**Status:** Recommendation pending Chair sign-off

When the Chair starts a meeting, the consent prompt has a toggle for "archive audio to Pinata." Should the default be on or off?

**Recommendation:** **Off**. Reasoning:
- Transcripts are sufficient for the constitutional audit trail.
- Pinata cost is small but data-minimization principles favor not storing what we don't need.
- Audio archival can always be opted into per meeting if a specific reason exists (e.g., a meeting expected to produce contentious motions).

**Required action:** Chair confirms. Document in CLAUDE.md once decided so it doesn't drift.

---

### Member opt-out attribution — how strict?

**Affects:** Phases 4 and 5 (agent prompts)
**Owner:** Legal + Chair
**Status:** Recommendation pending review

When a member opts out at check-in, what does that suppress?

**Recommendation:**
- Their speech still appears in the raw transcript (necessary for context).
- The transcript marks their turns as `[opted out]` rather than by name.
- The motion drafting agent must not quote opted-out members by name in any motion title or body.
- The agenda agent does not surface forum posts by opted-out members in personal-attribution contexts (but their proposal content remains visible — it was already posted publicly).

**Required action:** Review with legal counsel; refine if needed. Encode the final rules in the agent system prompts.

---

## 🟢 Has-a-recommendation (low risk to start without final answer)

### SBT point decay policy

**Affects:** Future SBT contract; not Meeting Mode v1
**Owner:** Founding team
**Status:** Three options on the table

The Meeting Mode agenda agent uses `member_activities` points as a proxy for SBT tier. Once SBT contracts ship, point decay matters.

Options:
- **(a)** No decay — lifetime points only.
- **(b)** 20% annual decay of prior year points.
- **(c)** Activity floor — drop tier if fewer than N points in rolling 12 months.

Doesn't block Phase 4. The agenda agent reads from `member_activities`, which already exists.

---

### Anonymous attendance / participation

**Affects:** Out of v1 scope, but worth deciding before Phase 3 ships
**Owner:** Founding team
**Status:** Deferred to v2

In the original master spec, anonymous voting (via Semaphore ZK-SNARKs) was a feature. v1 of Meeting Mode has none of this. Attendees are identified members; the attendee list is visible to other members during the meeting.

**Decision needed:** Confirm v1 attendance is non-anonymous. If yes, no action — that's what the SPEC says.

---

## Resolved questions

_Entries here are kept for history. Strike-through, don't delete._

_None yet._

---

## How to use this file

When a question resolves:

1. Move it from its current section to "Resolved questions."
2. Strike through the question with `~~text~~`.
3. Append the resolution underneath, dated.
4. If the resolution affects SPEC.md, update SPEC.md in the same commit.
5. If the resolution unblocks a phase, update ROADMAP.md.

Example:

> ### ~~Vocdoni AGPL license~~ — Resolved 2026-06-15
>
> **Resolution:** Pursued option (c). Snapshot is the v1 ballot layer with a Privy-derived census. Vocdoni remains an option for v2 if anonymity becomes a requirement.
>
> **Affects:** Phase 5 unblocked. `Ballot` port has a single implementation (`SnapshotBallot`) for now.

When a new question emerges mid-build:

1. Add it under the appropriate severity heading.
2. Reference it from the relevant SPEC.md or ROADMAP.md row.
3. Tag the owner and propose a recommendation if you have one.
