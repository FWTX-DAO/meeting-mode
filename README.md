# Meeting Mode

Meeting Mode turns the weekly FWTX DAO meeting into the platform's primary democratic event. It captures attendance, records the discussion, transcribes it in near-real time, and produces structured Robert's Rules outputs that the Chair reviews before anything goes on-chain.

This folder is the working contract for the feature. It is meant to be read by **DAO members evaluating what's being built**, by **contributors picking up tasks**, and by **Claude Code sessions** building the implementation.

---

## What you're looking at

Five documents, in the order you should read them depending on what you're here for.

| File | Read this if you want to know… |
|------|--------------------------------|
| **README.md** (this file) | What Meeting Mode is, where it stands, and how to start working on it. |
| **SPEC.md** | The full technical specification — data model, architecture, every phase, every acceptance criterion. The source of truth. |
| **ROADMAP.md** | What phase we're in, what's shipped, what's next, who owns what. |
| **CLAUDE_CODE_SESSION.md** | How to start a Claude Code session that builds this feature without you having to re-explain context every time. |
| **OPEN_QUESTIONS.md** | Decisions the DAO still owes itself before certain phases can ship. |

If you're just trying to understand the feature: read this file, skim SPEC.md sections 1 and 5.
If you're building: read CLAUDE_CODE_SESSION.md, then SPEC.md in full.
If you're a Chair or officer: read this file and OPEN_QUESTIONS.md.

---

## What Meeting Mode does (in plain English)

Today, FWTX DAO meetings produce a typed-up note in `/meeting-notes`. That's it. Someone has to remember what was said, write it down, and manually create follow-up motions if the meeting decided anything.

With Meeting Mode, a weekly meeting moves through this lifecycle automatically:

1. **24 hours before** — Claude reads the forum, prior meeting transcripts, and active projects, then drafts a Robert's Rules agenda. The Chair reviews, edits, and approves it. Members get a notification.
2. **At the meeting** — Members scan a QR code to check in (earning attendance credit on their passport). The Chair taps "Start meeting." Audio is captured in the browser, transcribed by Whisper in roughly 15-second chunks, and shown live on screen.
3. **When the Chair ends the meeting** — Claude reads the full transcript and surfaces candidate Robert's Rules main motions, each anchored to a verbatim quote from the discussion so the Chair can verify. The Chair edits, approves, or rejects.
4. **After approval** — Approved motions go to the on-chain ballot layer (Vocdoni, with Snapshot as a fallback if the licensing question stays unresolved). Members vote. Passed treasury motions queue at the Safe multisig with a 48-hour timelock per the constitution.

The constitutional rules (33% quorum, 51% threshold, Chair recognition required before publish) are enforced by the system. Nothing gets to a vote without the Chair's explicit approval.

---

## What Meeting Mode does *not* do

- **It does not replace the Chair.** No motion is auto-published. Claude drafts; the Chair decides.
- **It does not weight votes by contribution.** Higher passport tiers grant earlier agenda position and faster proposal review — never more vote weight. This is a structural safeguard against money-buys-votes dynamics.
- **It does not record members who opt out.** Verbal consent is obtained from the room at the start of every meeting. Anyone who objects is not recorded; if they wish to attend without being attributed, the agent suppresses quoting them by name.
- **It is not a calendar or video-conferencing app.** It assumes the meeting itself happens (in person, on Zoom, wherever). Meeting Mode is the governance layer on top.

---

## Status

| Phase | Scope | Status |
|-------|-------|--------|
| 1 | Live session state + manual transcript | Not started |
| 2 | Audio capture + Whisper transcription | Not started |
| 3 | QR check-in + attendance credit | Not started |
| 4 | Agenda agent + Chair review | Not started |
| 5 | Motion drafting + ballot publication | Not started — blocked by open questions |

See [`ROADMAP.md`](./ROADMAP.md) for live status, current owner, and the most recent acceptance-test results.

---

## How this fits the rest of the platform

Meeting Mode is **additive**. It extends the existing `meeting_notes` table — it does not replace it. Existing meeting notes continue to render normally. The list view at `/meeting-notes` gets a "status" badge and a "Join" button for live meetings.

The feature follows the established repo conventions:

- **Service / repository pattern.** All new code lives under `src/features/meetings/` following the `forum/` and `meeting-notes/` reference modules.
- **Server actions** for mutations. Next.js API routes only where streaming or external-API integration requires them (`/api/transcribe`).
- **React Query hooks** in `src/shared/hooks/` with the `useAuthReady()` guard.
- **Privy** for auth, **RBAC** for Chair gating, **Pinata** for optional audio archival, **Drizzle + Postgres** for storage.
- **Path aliases** as defined in `tsconfig.json` (`@features/*`, `@core/*`, `@shared/*`, etc.).

There are no new architectural patterns introduced by this feature. If something looks like it needs one, that's a signal to push back and reconsider.

---

## Cost

Running Meeting Mode for one 60-minute meeting costs about **$0.89** (Whisper chunked + re-pass, Sonnet agenda agent, Sonnet motion agent, Pinata audio storage). At four meetings per month, that's roughly **$43 per year**. Ballot-layer gas on Base is under $0.50 per election. Full breakdown in [`SPEC.md` § 6.4](./SPEC.md#64--cost-model).

---

## Getting started

**If you're a DAO member with feedback:** open an issue or post in the forum tagged `meeting-mode`. Concerns about consent, attribution, accessibility, or the consent flow specifically are extra-welcome.

**If you're a contributor picking up a task:** check [`ROADMAP.md`](./ROADMAP.md) for available work, then read the corresponding phase section in [`SPEC.md`](./SPEC.md). Every phase has explicit acceptance criteria — those are the contract.

**If you're using Claude Code to build:** open [`CLAUDE_CODE_SESSION.md`](./CLAUDE_CODE_SESSION.md). It has the exact priming prompt to paste at the start of a session and a per-phase task template.

---

## Why this matters

The FWTX constitution leaves Section 4.1 (Robert's Rules implementation) as a placeholder. Meeting Mode is effectively the reference implementation of that section. What we build here becomes the constitutional procedure — so doing it well matters more than usual.

The other reason it matters: weekly meetings are the only place where the DAO actually *decides* things. Everything else (forum posts, project proposals, bounty submissions) is preparation for or follow-through on a meeting. If we make meetings dramatically less work and dramatically more transparent, we make the whole organization function better.
