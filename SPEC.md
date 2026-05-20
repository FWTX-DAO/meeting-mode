# Meeting Mode — Technical Specification

**Version 1.0** · Post-hackathon scope · Source of truth for the build

This document is the working contract for Meeting Mode. As phases land, update Section 2.1 to mark components built. Open questions get checked off in [`OPEN_QUESTIONS.md`](./OPEN_QUESTIONS.md). New risks discovered during build are added to the relevant phase's risks subsection.

The Robert's Rules motion taxonomy in [§5 Phase 5](#phase-5--motion-drafting-and-ballot-publication) and the constitutional parameters (33% quorum, 51% threshold, 48h timelock, Chair recognition) are immutable in this document. If they need to change, the change goes through the DAO's normal amendment process and this document is updated to match.

---

## Table of contents

1. [Executive summary](#1--executive-summary)
2. [Current state of the codebase](#2--current-state-of-the-codebase)
3. [Data model](#3--data-model)
4. [Architecture](#4--architecture)
5. [Phased build plan](#5--phased-build-plan)
   - [Phase 1 — Live session state and manual transcript](#phase-1--live-session-state-and-manual-transcript)
   - [Phase 2 — Audio capture and Whisper transcription](#phase-2--audio-capture-and-whisper-transcription)
   - [Phase 3 — QR check-in and attendance credit](#phase-3--qr-check-in-and-attendance-credit)
   - [Phase 4 — Agenda agent and Chair review](#phase-4--agenda-agent-and-chair-review)
   - [Phase 5 — Motion drafting and ballot publication](#phase-5--motion-drafting-and-ballot-publication)
6. [Cross-cutting concerns](#6--cross-cutting-concerns)
7. [Immediate next actions](#7--immediate-next-actions)

---

## 1.  Executive summary

Meeting Mode turns the weekly FWTX DAO meeting into the primary democratic event of the organization. It captures attendance, records the discussion, transcribes it in near-real time, and produces structured Robert's Rules outputs that the Chair reviews before anything goes on-chain.

This document specifies the full feature set, broken into five sequential phases. Each phase ends in a shippable, demonstrable increment. Phases 1 and 2 are required to replace the existing static `meeting_notes` flow; Phases 3, 4, and 5 layer on the agenda agent, motion drafting, and on-chain vote linkage.

### 1.1  What changes from today

The `dao-platform` repository already has a `meeting_notes` table, a CRUD UI under `/meeting-notes`, an activities/passport_stamps system for contribution credit, Privy auth, RBAC, Pinata IPFS storage, and the service/repository pattern. Meeting Mode does not replace any of that. It extends the `meeting_notes` table, adds a live session route, a transcription pipeline, and downstream agents that consume the resulting transcript.

By the end of Phase 5, a meeting will move through this lifecycle without manual note-taking:

1. Chair schedules the meeting. The agenda agent drafts a Robert's Rules agenda from forum posts, past meetings, and active projects. Chair approves.
2. Members receive notifications. The night-before reminder includes the approved agenda.
3. On meeting day, Chair opens the live session. Members scan a QR code to check in and earn attendance credit.
4. Audio is captured in-browser, chunked, and transcribed by Whisper. The transcript scrolls live for the Chair and any remote observers.
5. Chair closes the meeting. The motion drafting agent extracts candidate main motions from the transcript and presents them for Chair review.
6. Approved motions are published to Vocdoni (or the chosen ballot layer) with the constitutionally required quorum and threshold rules.
7. After the vote closes, passed motions involving treasury action enter the 48-hour timelock before the Safe multisig executes.

### 1.2  Design principles carried forward

These constraints govern every decision in the spec below. They were established during the April design sessions and are not revisited in this document.

- **Two-layer architecture.** Blockchain handles trust and portability. The database handles operational mutability and queryability. If the database goes down, on-chain records remain intact.
- **Structural safeguards over policy rules.** Where possible, undesirable outcomes are made architecturally impossible rather than prohibited by policy. SBT levels affect attention and timing, never vote weight.
- **Abstraction lowers barriers.** Embedded wallets, passkey/Face ID auth, and QR-based check-in are required for adoption. No member should ever see a seed phrase.
- **Constitution is canonical.** 33% quorum, 51% majority of quorum, Chair recognition before on-chain submission. The app implements these — it does not override them.
- **Chair recognition is non-negotiable.** No motion reaches an on-chain vote without explicit Chair approval. The motion drafting agent surfaces candidates; it never auto-publishes.

---

## 2.  Current state of the codebase

Meeting Mode is built on the existing `dao-platform` foundation. The following components are already in place and are reused without modification unless explicitly noted.

### 2.1  Already built

| Component | Status and reuse |
|-----------|------------------|
| `meeting_notes` table | Postgres via Drizzle. Columns: `id, author_id, title, date, attendees, agenda, notes, action_items, tags, created_at, updated_at`. Extended in Phase 1 — not replaced. |
| `/meeting-notes` routes | List, new, edit, detail pages. List and detail are reused. The `new` page is replaced by `/meeting/[id]/live` for active sessions; manual note creation remains as a fallback. |
| Activities service | `activitiesService.trackActivity(userId, type, resourceType, resourceId)`. Consumed for `meeting_attended`, `meeting_spoke`, `motion_seconded` events. |
| `passport_stamps` | Contribution credit ledger. Each tracked activity awards points per the existing scoring table. |
| Privy auth + RBAC | Chair, Officer, Member, Guest roles. Chair role gates the start/end meeting actions and motion approval. |
| Pinata IPFS | Already wired. Used in Phase 2 for optional raw audio archival. |
| Service / repository pattern | All new code follows the existing convention. New code lives under `src/features/meetings/` with `services/`, `repository/`, `types/`. |
| React Query hooks | `useMeetingNotes` is the reference for new `useLiveMeeting`, `useMeetingTranscript`, `useMeetingAgenda` hooks. |

### 2.2  What is missing

Five things do not exist today. Phases 1 through 5 each add one of these:

- **Live session state.** A meeting that is currently in progress, distinct from a closed meeting note.
- **Audio capture and transcription pipeline.** MediaRecorder in the browser, chunked upload, server-side Whisper call, transcript accumulation.
- **QR-based attendance.** A per-meeting QR token that authenticates check-in and triggers contribution credit.
- **Agenda agent.** Pre-meeting Claude call that reads forum posts, prior meetings, and projects, then drafts a Robert's Rules agenda for Chair review.
- **Motion drafting agent and ballot integration.** Post-meeting Claude call that extracts candidate main motions from the transcript, plus the Chair-approval UI that publishes approved motions to the ballot layer.

---

## 3.  Data model

All schema changes are additive. No existing column is renamed or repurposed. Migrations are generated with `drizzle-kit` and applied via the existing `db:push` or `db:migrate` scripts.

### 3.1  `meeting_notes` — additions

Eight new columns are added to the existing table. Defaults are chosen so existing rows remain valid without backfill.

| Column | Type | Purpose |
|--------|------|---------|
| `status` | text | `scheduled \| live \| closed`. Defaults to `closed` for legacy rows. Set to `live` when Chair starts the session, `closed` when ended. |
| `scheduled_at` | timestamptz | Planned start time. Used by the agenda agent and the night-before reminder. |
| `started_at` | timestamptz | Actual start time, set when Chair taps Start meeting. |
| `ended_at` | timestamptz | Actual end time. Closes the session and triggers the motion drafting agent. |
| `qr_token` | text | Random URL-safe token. Used for the check-in URL `/meeting/[id]/checkin?token=...` |
| `transcript_text` | text | Accumulated Whisper output. Appended in chunks during the live session. |
| `audio_cid` | text (nullable) | Pinata CID of the concatenated raw audio. Optional; written only if recording archive is enabled for that meeting. |
| `recording_consent` | jsonb | `{ recorded: bool, consented_user_ids: text[], opted_out_user_ids: text[] }`. Captured at the start of the session per the constitutional consent requirement. |

### 3.2  `meeting_attendees` — new table

Replaces the comma-separated `attendees` text field for live sessions. The text field remains for backwards compatibility with imported historical meetings.

```sql
meeting_attendees (
  id text PRIMARY KEY,
  meeting_id text NOT NULL REFERENCES meeting_notes(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id),
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  check_in_method text NOT NULL,  -- 'qr' | 'manual' | 'remote'
  UNIQUE (meeting_id, user_id)
);
CREATE INDEX idx_meeting_attendees_meeting_id ON meeting_attendees(meeting_id);
CREATE INDEX idx_meeting_attendees_user_id ON meeting_attendees(user_id);
```

### 3.3  `meeting_agendas` — new table

Holds the agent-drafted agenda before and after Chair approval. Multiple revisions are kept so the audit trail is complete.

```sql
meeting_agendas (
  id text PRIMARY KEY,
  meeting_id text NOT NULL REFERENCES meeting_notes(id) ON DELETE CASCADE,
  revision integer NOT NULL DEFAULT 1,
  items jsonb NOT NULL,            -- ordered array of agenda items
  source_refs jsonb NOT NULL,      -- { forum_post_ids: [], project_ids: [], prior_meeting_ids: [] }
  generated_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  approved_by text REFERENCES users(id),
  UNIQUE (meeting_id, revision)
);
```

Each item in the `items` array has the shape:

```ts
{
  position: number,
  type: 'discussion' | 'main_motion' | 'information' | 'report',
  title: string,
  body: string,
  time_allocation_minutes: number,
  source_refs: { forum_post_ids: string[], project_ids: string[] },
  priority_score: number   // recency + SBT-weighted, computed by the agent
}
```

### 3.4  `meeting_motions` — new table

Holds candidate motions extracted by the motion drafting agent. Each motion progresses through `draft → chair_approved → published → voted`.

```sql
meeting_motions (
  id text PRIMARY KEY,
  meeting_id text NOT NULL REFERENCES meeting_notes(id) ON DELETE CASCADE,
  type text NOT NULL,              -- 'main_motion' | 'amendment' | 'treasury_release' | 'emergency'
  title text NOT NULL,
  body text NOT NULL,
  options jsonb NOT NULL,          -- ['Yes', 'No'] by default; can be multi-option
  quorum_pct integer NOT NULL DEFAULT 33,
  threshold_pct integer NOT NULL DEFAULT 51,
  vote_window_hours integer NOT NULL DEFAULT 72,
  budget_line_cents integer,       -- nullable; only for treasury_release
  transcript_anchor text,          -- character offset or quote excerpt from transcript
  status text NOT NULL DEFAULT 'draft',  -- draft | chair_approved | rejected | published | voted | executed
  drafted_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  approved_by text REFERENCES users(id),
  published_at timestamptz,
  vocdoni_election_id text,        -- nullable; written when published
  result jsonb                     -- written when vote closes
);
```

### 3.5  Activity types added

Three new `activity_type` values are tracked in the existing `member_activities` table. Point values follow the contribution scoring table ratified for the constitution.

| `activity_type` | Points | Trigger |
|-----------------|--------|---------|
| `meeting_attended` | 3 | Member checks in via QR or is manually marked present by Chair. |
| `meeting_spoke` | 2 | Member recognized by Chair as speaker. Logged manually by Chair or detected from transcript speaker turns in Phase 5. |
| `motion_seconded` | 2 | Member seconds a motion. Logged by Chair from the live session UI. |

---

## 4.  Architecture

The system follows the existing `dao-platform` conventions: feature module under `src/features/meetings/`, service and repository layers, Next.js server actions for mutations, React Query hooks for client data fetching, and Next.js API routes only where streaming or external API calls require them.

### 4.1  File layout

```
src/features/meetings/
  ├── services/
  │   ├── meetings.service.ts       — high-level orchestration (start, end, attendance)
  │   ├── transcription.service.ts  — Whisper API client, chunk buffering
  │   ├── agenda.service.ts         — Claude API call for agenda drafting
  │   └── motions.service.ts        — Claude API call for motion extraction
  ├── repository/
  │   ├── meetings.repository.ts
  │   ├── attendees.repository.ts
  │   ├── agendas.repository.ts
  │   └── motions.repository.ts
  ├── types/
  │   ├── meeting.types.ts
  │   ├── agenda.types.ts
  │   └── motion.types.ts
  └── prompts/
      ├── agenda-prompt.ts
      └── motion-prompt.ts

src/app/(platform)/meeting/[id]/
  ├── live/page.tsx        — Chair view, recording controls, live transcript
  ├── checkin/page.tsx     — QR landing page for member check-in
  ├── agenda/page.tsx      — Chair review and approval UI
  └── motions/page.tsx     — Chair motion approval UI

src/app/api/
  ├── transcribe/route.ts  — Whisper chunk receiver
  └── meetings/
      ├── start/route.ts
      ├── end/route.ts
      └── checkin/route.ts

src/shared/hooks/
  ├── useLiveMeeting.ts
  ├── useMeetingTranscript.ts
  ├── useMeetingAgenda.ts
  └── useMeetingMotions.ts
```

### 4.2  Data flow — live session

The recording pipeline is the most novel part of the architecture. It uses the browser's MediaRecorder API, an authenticated upload route, and the OpenAI Whisper API.

1. Chair taps **Start meeting** on `/meeting/[id]/live`. Client-side, MediaRecorder is instantiated with mimeType `audio/webm` and a timeslice of 15 seconds.
2. Each `ondataavailable` event fires with a Blob. The blob is wrapped in FormData and POSTed to `/api/transcribe` with the `meeting_id`.
3. The API route validates the Chair's session, forwards the blob to OpenAI's `audio.transcriptions.create` endpoint with model `whisper-1`, and receives `{ text }`.
4. The route appends the returned text to `meeting_notes.transcript_text` and returns the new transcript. The client merges this into local state and displays it.
5. In parallel, if audio archival is enabled for this meeting, each blob is also pushed to Pinata. The CIDs are concatenated client-side and stored as `audio_cid` only on **End meeting**.
6. Chair taps **End meeting**. The client stops the recorder. A final flush ensures any in-flight chunk completes. `ended_at` is written; `status` flips to `closed`; the motion drafting agent is invoked asynchronously.

### 4.3  Agent integration

Two distinct Claude API calls are made. Both use the `claude-sonnet-4-6` model. Both run server-side via server actions — never from the client. Both produce structured JSON that is validated against a Zod schema before being written to the database.

#### 4.3.1  Agenda agent (Phase 4)

Triggered manually by the Chair when they tap **Generate agenda** on the meeting detail page, typically 24 hours before the scheduled meeting. Inputs:

- All `forum_posts` with `status=open` created since the last meeting.
- `transcript_text` and motions from the most recent two closed meetings.
- All `projects` with `status` in (`proposed`, `active`).
- `member_activities` for SBT-weighted priority scoring.

Output is a structured agenda matching the `meeting_agendas.items` schema. The Chair reviews, reorders, edits, or rejects items. Approved agenda is saved as a new revision and pushed to members as a notification.

#### 4.3.2  Motion drafting agent (Phase 5)

Triggered automatically when the Chair taps **End meeting**. Inputs:

- Full `transcript_text` of the just-ended meeting.
- Approved agenda items from `meeting_agendas`.
- The Robert's Rules motion taxonomy embedded in the system prompt.

Output is a structured array of candidate motions matching the `meeting_motions` schema. Each motion includes a `transcript_anchor` (a verbatim quote from the transcript) so the Chair can verify the agent's interpretation. Motions arrive in `status=draft` and require explicit Chair approval before publish.

---

## 5.  Phased build plan

The work is broken into five phases. Each phase ends in a shippable, demonstrable increment that the DAO can use in real meetings. No phase requires the next phase to be useful.

| Phase | Scope | Time est. | Demo end-state |
|-------|-------|-----------|----------------|
| **1** | Live session state + manual transcript | 3–5 days | Chair can start a live meeting, type notes that auto-save, and end it. |
| **2** | Audio capture + Whisper transcription | 5–7 days | Browser records audio. Live transcript appears for the Chair. Final transcript saved. |
| **3** | QR check-in + attendance credit | 2–3 days | Members scan a QR code, get checked in, and earn contribution points automatically. |
| **4** | Agenda agent + Chair review | 5–7 days | Chair generates an AI-drafted agenda from real DAO content, reviews, and approves it. |
| **5** | Motion drafting + Vocdoni publish | 7–10 days | Post-meeting, the agent surfaces candidate motions. Chair approves and publishes to Vocdoni. |

---

### Phase 1 — Live session state and manual transcript

**Goal:** replace the static `meeting_notes/new` page with a live session route that the Chair can start, run, and end. No audio yet — just structured state and manual note-taking with auto-save.

#### Deliverables

- Schema migration adding `status, scheduled_at, started_at, ended_at, qr_token, transcript_text, audio_cid, recording_consent` to `meeting_notes`.
- Migration adding `meeting_attendees` table.
- Feature module skeleton: `src/features/meetings/` with service, repository, and types layers following the `forum` reference.
- Server actions: `createScheduledMeeting`, `startMeeting`, `endMeeting`, `appendToTranscript`.
- Page: `/meeting/[id]/live` with three states (scheduled, live, closed). In live state, a textarea auto-saves every 5 seconds via debounced server action.
- Update `/meeting-notes` list to show status badges and a **Join** button for live meetings.
- RBAC: only Chair role can call `startMeeting` and `endMeeting`.

#### Acceptance criteria

- Chair can create a scheduled meeting via `/meeting/new` (existing form, extended with date/time picker).
- Chair sees a **Start meeting** button on `/meeting/[id]/live` when `status=scheduled`.
- Tapping Start meeting flips `status` to `live`, sets `started_at`, and reveals the live transcript textarea.
- Anything typed in the textarea is persisted within 5 seconds. Reloading the page restores the full transcript.
- Tapping **End meeting** flips `status` to `closed`, sets `ended_at`, and redirects to `/meeting-notes/[id]`.
- Existing `meeting_notes` (status defaults to `closed`) render correctly in the list.

#### Cuts deferred to later phases

- Audio capture (Phase 2).
- Attendance tracking (Phase 3).
- Agenda display in the live view (Phase 4).
- Motion extraction (Phase 5).

#### Risks

- **Auto-save conflict resolution.** If the network drops mid-meeting, the client must queue appends and retry on reconnect. Use the existing React Query mutation retry config — do not invent new logic.
- **Migration on production data.** All new columns must have safe defaults. `status` defaults to `closed` for existing rows; `recording_consent` defaults to an empty jsonb.

---

### Phase 2 — Audio capture and Whisper transcription

**Goal:** replace the manual textarea from Phase 1 with browser-based audio capture, server-side Whisper transcription, and a live-updating transcript display.

#### Deliverables

- `/api/transcribe` route that accepts multipart FormData with an audio blob, forwards to OpenAI Whisper, appends the returned text to `meeting_notes.transcript_text`, and returns the appended chunk.
- `MeetingRecorder` client component that wraps MediaRecorder with a 15-second timeslice, queues chunks for upload, and handles browser permission prompts.
- Live transcript view: scrollable, auto-scroll-to-bottom unless the Chair manually scrolls up. Updates within ~15 seconds of speech.
- Consent prompt at the start of the session: Chair confirms verbal consent has been obtained. `recording_consent.recorded` is set to `true`. Members can be added to `opted_out_user_ids` later in Phase 3.
- Optional audio archival: a toggle in the consent prompt enables pushing chunks to Pinata. `audio_cid` is written on End meeting.
- Full-audio re-transcription pass: on End meeting, if archival is enabled, the server runs a single Whisper call on the concatenated audio and overwrites `transcript_text` with the cleaner result. This eliminates the chunk-boundary clipping issue.

#### Acceptance criteria

- Chair grants microphone permission once. Recording starts immediately.
- Chair sees a live transcript that updates roughly every 15 seconds during the meeting.
- Network interruptions are recovered: chunks queue locally and upload on reconnect. No transcript content is lost.
- On End meeting, `transcript_text` contains the full transcript. If archival was on, `audio_cid` is set and the cleaner full-audio transcription has overwritten the chunked version.
- The browser tab can be reloaded mid-meeting without losing transcript content (server is the source of truth).

#### Risks and decisions

- **Chunk boundary errors.** Whisper occasionally clips words at the 15-second boundary. The full-audio re-transcription on End meeting is the primary mitigation. For meetings where archival is disabled, the chunked transcript is the final version — this is acceptable for v1.
- **Cost.** Whisper API is currently $0.006 per minute. A 60-minute meeting costs ~$0.36 for chunked + ~$0.36 for the re-pass if archival is on. At 4 meetings/month, this is under $5/month.
- **Browser support.** MediaRecorder is supported in all evergreen browsers. iOS Safari has historical quirks with `audio/webm` — test on the Chair's actual demo device. If iOS Safari fails, fall back to `audio/mp4`.
- **HTTPS required.** MediaRecorder requires a secure context. Localhost works for dev. Production must be on HTTPS (already true for Netlify deployments).
- **OpenAI API key handling.** Stored as `OPENAI_API_KEY` env var. Never sent to the client. The `/api/transcribe` route is the only place it is read.

---

### Phase 3 — QR check-in and attendance credit

**Goal:** members can scan a QR code, authenticate, and be checked in to the meeting. Check-in awards 3 contribution points via the existing activities system.

#### Deliverables

- `qr_token` generation on `startMeeting` — random URL-safe token written to `meeting_notes`.
- `/meeting/[id]/checkin?token=...` landing page. Verifies token matches the live meeting, verifies the user is authenticated via Privy, creates a `meeting_attendees` row, calls `activitiesService.trackActivity(userId, 'meeting_attended', 'meeting', meetingId)`.
- QR code display on `/meeting/[id]/live` for the Chair to project or share. Uses an existing QR library (`qrcode.react` or similar).
- Live attendee list visible to the Chair, updating in real time as members check in.
- Manual attendance fallback: Chair can manually mark a member present from the attendee list, with `check_in_method='manual'`.
- Remote attendance: members not physically present can tap a **Join meeting** button from the meeting detail page during the live state, with `check_in_method='remote'`.
- Per-member opt-out of recording: when a member checks in, they see a consent confirmation. If they decline, their `user_id` is added to `recording_consent.opted_out_user_ids`.

#### Acceptance criteria

- Chair projects the QR code. A member with a phone scans it, taps through Privy auth (if not already logged in), and sees a confirmation screen within 5 seconds.
- The Chair's live attendee list shows the new member within 2 seconds of check-in.
- The member's `passport_stamps` balance increases by 3 points, visible on their profile.
- Re-scanning the same QR code does not double-credit (UNIQUE constraint on `meeting_id + user_id`).
- After `ended_at` is set, the QR code stops accepting check-ins.

#### Risks and decisions

- **Token expiry.** `qr_token` is valid only while `status=live`. No expiry timer needed beyond that — checking status is sufficient.
- **Bot defense.** Privy auth is the gate. No additional CAPTCHA needed; only authenticated members can check in.
- **Privacy of attendee list.** Visible to all logged-in members during the meeting, consistent with the FWTX constitution's transparency principles. Anonymous-only members (Phase deferred from earlier scope) are not in v1.

---

### Phase 4 — Agenda agent and Chair review

**Goal:** 24 hours before the meeting, the Chair taps **Generate agenda**. Claude reads the relevant DAO context and drafts a Robert's Rules agenda. Chair reviews, edits, approves. Members are notified.

#### Deliverables

- `meeting_agendas` table migration.
- `agenda.service.ts`: context builder pulls forum posts, prior meeting transcripts, projects, `member_activities`. Builds a structured prompt.
- System prompt for the agenda agent encoding the Robert's Rules motion taxonomy and the SBT-weighted priority scoring formula.
- Claude API call using `claude-sonnet-4-6` with structured outputs (JSON mode). Output validated against the `meeting_agendas.items` Zod schema.
- `/meeting/[id]/agenda` page: shows the drafted agenda. Chair can reorder (drag-and-drop), edit (inline), delete, or add items. Save creates a new revision.
- **Approve** button: sets `approved_at` and `approved_by`, flips the meeting's effective agenda, and triggers a notification to all members.
- Member-facing agenda display on the meeting detail page (read-only).

#### Prompt construction outline

The agent receives a system prompt encoding the constitution's rules and a user prompt containing the structured context. Both prompts live in `src/features/meetings/prompts/agenda-prompt.ts` and are versioned with the codebase.

```
SYSTEM:
You are an agenda drafter for FWTX DAO. You produce agendas
following Robert's Rules of Order, scoped to a 60-minute meeting.

Motion types: main_motion, amendment, treasury_release, emergency,
point_of_order, dissolution. Only main_motion and treasury_release
appear in agendas — others arise during the meeting.

Output is a JSON array of agenda items conforming to this schema:
{ position, type, title, body, time_allocation_minutes, source_refs,
  priority_score }

Priority score = recency_weight + sbt_priority_weight + topic_cluster_score.
Higher SBT levels grant earlier agenda position only — never vote weight.

USER:
[Context: forum posts, prior transcripts, projects, member activity]
[Constraint: total time_allocation_minutes <= 50, leaving 10 minutes
 for opening, closing, and unexpected items]
Draft an ordered agenda.
```

#### Acceptance criteria

- Chair taps **Generate agenda** 24 hours before the meeting. A draft appears within 30 seconds.
- Each agenda item links back to its source forum posts or projects.
- Chair can reorder, edit text, change time allocations, delete items, or add manual items.
- On approve, the agenda is locked (revision incremented; previous revisions preserved for audit). All members receive a notification with the agenda preview.
- If the Chair generates a new draft after approving, it creates revision N+1; the approved revision remains the active one until the new one is approved.

#### Risks and decisions

- **Cost.** A single Sonnet call with ~5k input tokens and ~2k output tokens costs roughly $0.05. One agenda per week is negligible.
- **Hallucinated source references.** The agent must only cite `forum_post_ids` and `project_ids` that appear in the context. Validate post-generation that every cited ID exists in the input. Reject the draft and retry once if any are fabricated.
- **SBT priority gaming.** Until SBT contracts ship, the priority_score uses `member_activities` points as a proxy. The formula is documented and reviewable by members — transparency is the structural safeguard.

---

### Phase 5 — Motion drafting and ballot publication

**Goal:** when the Chair ends the meeting, Claude reads the transcript and surfaces candidate main motions for Chair review. Approved motions are published to Vocdoni (or chosen ballot layer) with the constitutionally required quorum and threshold.

> **Blocked by:** the Vocdoni AGPL licensing question (see [`OPEN_QUESTIONS.md`](./OPEN_QUESTIONS.md#vocdoni-agpl-license)). Phases 1–4 can proceed without resolution.

#### Deliverables

- `meeting_motions` table migration.
- `motions.service.ts`: takes the transcript and approved agenda, returns an array of candidate motions matching the `meeting_motions` schema.
- System prompt for the motion drafting agent encoding the Robert's Rules main motion threshold and the constitutional voting parameters.
- Claude API call. Output includes `transcript_anchor` — a verbatim quote from the transcript — for each candidate motion, so the Chair can verify the agent's interpretation.
- `/meeting/[id]/motions` page: shows each candidate motion alongside its transcript anchor. Chair can edit, approve, or reject.
- Vocdoni integration (or alternative if AGPL question is unresolved): on approve, publish the motion as an election with `quorum=33%`, `threshold=51%`, `vote_window=72h`.
- Vote result polling: server-side cron or webhook reads the election result when the vote window closes. Writes `meeting_motions.result` and flips status to `voted` or `executed`.
- Treasury motions: if `type=treasury_release` and the vote passes, a separate execution step initiates the Safe multisig transaction with the 48-hour timelock per the constitution. v1 may stop at the Safe queue step and require manual signer action.

#### Robert's Rules motion taxonomy enforced by the agent

Reproduced from the master design specification. The agent's system prompt includes this table verbatim.

| Motion type | Trigger | Required |
|-------------|---------|----------|
| Main motion | New action or commitment by the DAO | Chair recognition + second + quorum vote |
| Amendment | Modifying an existing main motion | Must be proposed before the original vote closes |
| Treasury release | Any payment above $500 USDC | Full member vote + 48h timelock |
| Emergency motion | Time-sensitive issue between meetings | Chair declares emergency; 24h vote window; 60% threshold |
| Point of order | Procedural challenge to a motion or process | Any member may raise; Chair rules immediately |

#### Acceptance criteria

- On End meeting, the motions page is populated within 60 seconds with candidate motions.
- Each motion shows its transcript anchor as a clickable excerpt. Clicking jumps to that point in the transcript.
- Chair edits a motion title or body, then approves. `status` flips to `chair_approved`; `published_at` is set when the ballot publishes.
- Members receive a notification within 1 minute of publication, with a deep link to the ballot.
- After the vote window closes, the result is written and the meeting detail page shows pass/fail with vote counts.
- A passed treasury_release motion appears in the Safe queue (or the chosen v1 equivalent) within 5 minutes of vote close.

#### Risks and decisions

- **Vocdoni AGPL question.** Flagged in April as an unresolved legal risk. If counsel has not cleared it by the time Phase 5 begins, the fallback is Snapshot with a Privy-derived census. The motion publication interface is abstracted behind a `Ballot` port so the implementation can be swapped without touching `motions.service.ts`.
- **False-positive motions.** Not every transcript discussion is a motion. The agent must err toward fewer, higher-confidence candidates. A `confidence_score` field on the prompt output lets the UI default to showing only items above a threshold (e.g., 0.7).
- **Chair-only safeguard.** No motion is ever auto-published. The Chair-approve step is the constitutionally required recognition. The motion drafting agent is explicitly an assistant to the Chair, not a substitute.
- **Safe execution.** v1 stops at the Safe queue. A signer must manually approve. Full automation requires a separate executor module out of scope here.

---

## 6.  Cross-cutting concerns

### 6.1  Consent and recording legality

Texas is a one-party consent state for audio recording. The DAO's policy is stricter: verbal consent is obtained from the room at the start of every meeting, and the `recording_consent.recorded` flag captures this. Any member who objects is not recorded — practically, this means the meeting is not held without resolving the objection. The opt-out flag exists for the case where a member wishes to attend but not have their speech attributed; in that case, the agent's motion drafting must suppress quoting them. This is enforced in the prompt and verified in post-processing.

### 6.2  Permissions matrix

| Action | Chair | Officer | Member | Guest |
|--------|-------|---------|--------|-------|
| Create scheduled meeting | ✅ | ✅ | ❌ | ❌ |
| Start / end meeting | ✅ | Delegate only | ❌ | ❌ |
| Generate / approve agenda | ✅ | Generate only | ❌ | ❌ |
| Approve / publish motion | ✅ | ❌ | ❌ | ❌ |
| Check in via QR | ✅ | ✅ | ✅ | ❌ |
| View live transcript | ✅ | ✅ | ✅ | ❌ |
| View closed meeting detail | ✅ | ✅ | ✅ | ❌ |

### 6.3  Environment variables

New variables introduced by Meeting Mode:

```env
OPENAI_API_KEY=                  # Whisper transcription
ANTHROPIC_API_KEY=               # Already present; used by agenda + motion agents
WHISPER_MODEL=whisper-1
WHISPER_CHUNK_SECONDS=15
MEETING_AUDIO_ARCHIVE_DEFAULT=false
VOCDONI_API_URL=                 # Phase 5
VOCDONI_API_KEY=                 # Phase 5
SAFE_ADDRESS=                    # Phase 5; treasury motion target
SAFE_CHAIN_ID=8453               # Base mainnet
```

### 6.4  Cost model

| Component | Per meeting (60 min) | Per month (4 mtgs) | Per year |
|-----------|---------------------|---------------------|----------|
| Whisper chunked | $0.36 | $1.44 | $17.28 |
| Whisper re-pass | $0.36 | $1.44 | $17.28 |
| Sonnet agenda agent | $0.05 | $0.20 | $2.40 |
| Sonnet motion agent | $0.10 | $0.40 | $4.80 |
| Pinata storage (audio) | ~$0.02 | ~$0.08 | ~$1.00 |
| **Total** | **$0.89** | **$3.56** | **$42.76** |

Vocdoni costs depend on the chain — on Base, an election creation is under $0.50 in gas. Safe execution costs vary by transaction. Neither is a recurring fixed cost.

---

## 7.  Immediate next actions

To start Phase 1 this week:

1. Create the feature module skeleton: `src/features/meetings/` following the `forum/` reference. Empty service, repository, types files. Commit.
2. Write the schema migration adding the new columns to `meeting_notes` and the `meeting_attendees` table. Run `bun drizzle-kit generate` and `db:push` against a local Postgres branch.
3. Wire up the three server actions: `createScheduledMeeting`, `startMeeting`, `endMeeting`. RBAC-gated to Chair.
4. Build `/meeting/[id]/live` with the three-state UI. Manual textarea with debounced auto-save.
5. Extend `/meeting-notes` list with the status badge and Join button.
6. Add a Chair role check to `/meeting/new` to gate creation.
7. Smoke test the full Phase 1 flow with a real account before moving to Phase 2.
