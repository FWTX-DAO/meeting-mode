# Meeting Mode App Scaffold — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Scaffold a standalone Next.js prototype in this repo, wire it to Supabase, and implement Phase 1 (live session state + manual transcript with auto-save).

**Architecture:** Layered service architecture within Next.js App Router. Server actions call services, services call repositories, repositories use Drizzle. Auth via Privy with RBAC role checks. Feature code lives under `src/app/_services/meetings/` matching the forum reference pattern.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind CSS 4, Drizzle ORM, Supabase Postgres, Privy auth, React Query 5, Bun, uuidv7 for IDs.

---

## Task 1: Scaffold Next.js App and Install Dependencies

**Files:**
- Create: `package.json` (via create-next-app)
- Create: `next.config.ts`
- Create: `tailwind.config.ts`
- Create: `tsconfig.json`
- Create: `.env.example`
- Create: `.env.local`

- [ ] **Step 1: Create Next.js app**

Run from the repo root:
```bash
cd /Users/krust-mac/Workspaces/FWTXDAO/meeting-mode
bunx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --turbopack --use-bun
```

Answer prompts: Yes to TypeScript, Tailwind, ESLint, App Router, src directory, Turbopack. Select defaults for anything else. If prompted to overwrite existing files (README.md, .gitignore), accept.

- [ ] **Step 2: Install runtime dependencies**

```bash
bun add drizzle-orm postgres @privy-io/react-auth @privy-io/server-auth @tanstack/react-query uuidv7 zod lucide-react
```

- [ ] **Step 3: Install dev dependencies**

```bash
bun add -D drizzle-kit dotenv tsx @types/node
```

- [ ] **Step 4: Create `.env.example`**

```env
DATABASE_URL=
NEXT_PUBLIC_PRIVY_APP_ID=
PRIVY_APP_SECRET=
PRIVY_VERIFICATION_KEY=
OPENAI_API_KEY=
```

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app with dependencies"
```

---

## Task 2: Configure TypeScript Path Aliases

**Files:**
- Modify: `tsconfig.json`

- [ ] **Step 1: Update tsconfig paths**

Replace the `paths` block in `tsconfig.json` to match dao-platform conventions:

```json
"paths": {
  "@/*": ["./src/*"],
  "@app/*": ["./src/app/*"],
  "@actions/*": ["./src/app/_actions/*"],
  "@services/*": ["./src/app/_services/*"],
  "@core/*": ["./src/core/*"],
  "@shared/*": ["./src/shared/*"],
  "@components/*": ["./src/shared/components/*"],
  "@hooks/*": ["./src/shared/hooks/*"],
  "@utils/*": ["./src/shared/utils/*"]
}
```

- [ ] **Step 2: Commit**

```bash
git add tsconfig.json
git commit -m "chore: add dao-platform path aliases"
```

---

## Task 3: Create Drizzle Config

**Files:**
- Create: `drizzle.config.ts`

- [ ] **Step 1: Write drizzle.config.ts**

```ts
import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });

export default defineConfig({
  schema: "./src/core/database/schema.ts",
  out: "./src/core/database/migrations",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
  verbose: true,
  strict: true,
  tablesFilter: ["!_*"],
  breakpoints: true,
});
```

- [ ] **Step 2: Add Drizzle scripts to package.json**

Add to the `scripts` section:

```json
"db:generate": "drizzle-kit generate",
"db:push": "drizzle-kit push",
"db:studio": "drizzle-kit studio",
"db:check": "drizzle-kit check"
```

- [ ] **Step 3: Commit**

```bash
git add drizzle.config.ts package.json
git commit -m "chore: add Drizzle config and DB scripts"
```

---

## Task 4: Create Directory Structure

**Files:**
- Create: directory tree (empty shells)

- [ ] **Step 1: Create all directories**

```bash
mkdir -p src/core/database
mkdir -p src/core/auth
mkdir -p src/app/_services/meetings/types
mkdir -p src/app/_services/meetings/services
mkdir -p src/app/_actions
mkdir -p src/app/_providers
mkdir -p src/app/_lib
mkdir -p src/shared/hooks
mkdir -p src/shared/constants
mkdir -p src/shared/components
mkdir -p src/shared/utils
mkdir -p src/app/\(platform\)/meeting-notes
mkdir -p src/app/\(platform\)/meeting/\[id\]/live
```

- [ ] **Step 2: Commit**

```bash
git add -A
git commit -m "chore: create directory structure"
```

---

## Task 5: Write Database Schema

**Files:**
- Create: `src/core/database/schema.ts`
- Create: `src/core/database/index.ts`

- [ ] **Step 1: Write the full Drizzle schema**

Create `src/core/database/schema.ts` with all four tables from SPEC §3:

```ts
import {
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  pgTable,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import type { InferSelectModel, InferInsertModel } from "drizzle-orm";

// ── Users ──────────────────────────────────────────────────────────────
export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    privyDid: text("privy_did").unique().notNull(),
    username: text("username").unique(),
    email: text("email"),
    avatarUrl: text("avatar_url"),
    bio: text("bio"),
    walletAddress: text("wallet_address"),
    onboardingStatus: text("onboarding_status").default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("idx_users_privy_did").on(table.privyDid)],
);

export const usersRelations = relations(users, ({ many }) => ({
  meetingNotes: many(meetingNotes),
  meetingAttendees: many(meetingAttendees),
}));

// ── Meeting Notes ──────────────────────────────────────────────────────
// Existing columns from dao-platform plus 8 new Meeting Mode columns.
export const meetingNotes = pgTable(
  "meeting_notes",
  {
    id: text("id").primaryKey(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    date: text("date").notNull(),
    attendees: text("attendees"),
    agenda: text("agenda"),
    notes: text("notes").notNull().default(""),
    actionItems: text("action_items"),
    tags: text("tags"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),

    // Meeting Mode extensions (Phase 1+)
    status: text("status").notNull().default("closed"), // scheduled | live | closed
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    qrToken: text("qr_token"),
    transcriptText: text("transcript_text").default(""),
    audioCid: text("audio_cid"),
    recordingConsent: jsonb("recording_consent").$type<{
      recorded: boolean;
      consentedUserIds: string[];
      optedOutUserIds: string[];
    }>().default({
      recorded: false,
      consentedUserIds: [],
      optedOutUserIds: [],
    }),
  },
  (table) => [
    index("idx_meeting_notes_author_id").on(table.authorId),
    index("idx_meeting_notes_date").on(table.date),
    index("idx_meeting_notes_status").on(table.status),
  ],
);

export const meetingNotesRelations = relations(meetingNotes, ({ one, many }) => ({
  author: one(users, {
    fields: [meetingNotes.authorId],
    references: [users.id],
  }),
  attendees: many(meetingAttendees),
  agendas: many(meetingAgendas),
  motions: many(meetingMotions),
}));

// ── Meeting Attendees ──────────────────────────────────────────────────
export const meetingAttendees = pgTable(
  "meeting_attendees",
  {
    id: text("id").primaryKey(),
    meetingId: text("meeting_id")
      .notNull()
      .references(() => meetingNotes.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    checkInMethod: text("check_in_method").notNull(), // qr | manual | remote
  },
  (table) => [
    index("idx_meeting_attendees_meeting_id").on(table.meetingId),
    index("idx_meeting_attendees_user_id").on(table.userId),
    uniqueIndex("idx_meeting_attendees_unique").on(
      table.meetingId,
      table.userId,
    ),
  ],
);

export const meetingAttendeesRelations = relations(
  meetingAttendees,
  ({ one }) => ({
    meeting: one(meetingNotes, {
      fields: [meetingAttendees.meetingId],
      references: [meetingNotes.id],
    }),
    user: one(users, {
      fields: [meetingAttendees.userId],
      references: [users.id],
    }),
  }),
);

// ── Meeting Agendas ────────────────────────────────────────────────────
export const meetingAgendas = pgTable(
  "meeting_agendas",
  {
    id: text("id").primaryKey(),
    meetingId: text("meeting_id")
      .notNull()
      .references(() => meetingNotes.id, { onDelete: "cascade" }),
    revision: integer("revision").notNull().default(1),
    items: jsonb("items").notNull().$type<AgendaItem[]>(),
    sourceRefs: jsonb("source_refs")
      .notNull()
      .$type<{
        forumPostIds: string[];
        projectIds: string[];
        priorMeetingIds: string[];
      }>(),
    generatedAt: timestamp("generated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedBy: text("approved_by").references(() => users.id),
  },
  (table) => [
    uniqueIndex("idx_meeting_agendas_unique").on(
      table.meetingId,
      table.revision,
    ),
  ],
);

export type AgendaItem = {
  position: number;
  type: "discussion" | "main_motion" | "information" | "report";
  title: string;
  body: string;
  timeAllocationMinutes: number;
  sourceRefs: { forumPostIds: string[]; projectIds: string[] };
  priorityScore: number;
};

export const meetingAgendasRelations = relations(
  meetingAgendas,
  ({ one }) => ({
    meeting: one(meetingNotes, {
      fields: [meetingAgendas.meetingId],
      references: [meetingNotes.id],
    }),
    approver: one(users, {
      fields: [meetingAgendas.approvedBy],
      references: [users.id],
    }),
  }),
);

// ── Meeting Motions ────────────────────────────────────────────────────
export const meetingMotions = pgTable(
  "meeting_motions",
  {
    id: text("id").primaryKey(),
    meetingId: text("meeting_id")
      .notNull()
      .references(() => meetingNotes.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // main_motion | amendment | treasury_release | emergency
    title: text("title").notNull(),
    body: text("body").notNull(),
    options: jsonb("options").notNull().$type<string[]>().default(["Yes", "No"]),
    quorumPct: integer("quorum_pct").notNull().default(33),
    thresholdPct: integer("threshold_pct").notNull().default(51),
    voteWindowHours: integer("vote_window_hours").notNull().default(72),
    budgetLineCents: integer("budget_line_cents"),
    transcriptAnchor: text("transcript_anchor"),
    status: text("status").notNull().default("draft"), // draft | chair_approved | rejected | published | voted | executed
    draftedAt: timestamp("drafted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedBy: text("approved_by").references(() => users.id),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    vocdoniElectionId: text("vocdoni_election_id"),
    result: jsonb("result"),
  },
  (table) => [
    index("idx_meeting_motions_meeting_id").on(table.meetingId),
    index("idx_meeting_motions_status").on(table.status),
  ],
);

export const meetingMotionsRelations = relations(
  meetingMotions,
  ({ one }) => ({
    meeting: one(meetingNotes, {
      fields: [meetingMotions.meetingId],
      references: [meetingNotes.id],
    }),
    approver: one(users, {
      fields: [meetingMotions.approvedBy],
      references: [users.id],
    }),
  }),
);

// ── Type Exports ───────────────────────────────────────────────────────
export type User = InferSelectModel<typeof users>;
export type NewUser = InferInsertModel<typeof users>;
export type MeetingNote = InferSelectModel<typeof meetingNotes>;
export type NewMeetingNote = InferInsertModel<typeof meetingNotes>;
export type MeetingAttendee = InferSelectModel<typeof meetingAttendees>;
export type NewMeetingAttendee = InferInsertModel<typeof meetingAttendees>;
export type MeetingAgenda = InferSelectModel<typeof meetingAgendas>;
export type NewMeetingAgenda = InferInsertModel<typeof meetingAgendas>;
export type MeetingMotion = InferSelectModel<typeof meetingMotions>;
export type NewMeetingMotion = InferInsertModel<typeof meetingMotions>;
```

- [ ] **Step 2: Write database client singleton**

Create `src/core/database/index.ts`:

```ts
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const client = postgres(process.env.DATABASE_URL!);
export const db = drizzle(client, { schema });
```

- [ ] **Step 3: Commit**

```bash
git add src/core/database/
git commit -m "feat: add Drizzle schema with all four meeting tables"
```

---

## Task 6: Create Supabase Project and Push Schema

**Files:**
- Modify: `.env.local` (add DATABASE_URL)

- [ ] **Step 1: Create Supabase project**

Use the Supabase MCP tools to create a project in the closest US region. Ask the user which organization to use. After creation, get the project URL and connection string.

- [ ] **Step 2: Write connection string to `.env.local`**

```
DATABASE_URL=postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres
```

- [ ] **Step 3: Push schema to Supabase**

```bash
bun run db:push
```

- [ ] **Step 4: Verify tables exist**

Use Supabase MCP `list_tables` to confirm all four tables were created.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: wire Supabase and push schema"
```

---

## Task 7: Create Shared Utilities

**Files:**
- Create: `src/shared/utils/action-result.ts`
- Create: `src/shared/constants/query-keys.ts`

- [ ] **Step 1: Write action result helpers**

Create `src/shared/utils/action-result.ts`:

```ts
export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export function actionSuccess<T>(data: T): ActionResult<T> {
  return { success: true, data };
}

export function actionError(error: string): ActionResult<never> {
  return { success: false, error };
}
```

- [ ] **Step 2: Write query key constants**

Create `src/shared/constants/query-keys.ts`:

```ts
export const queryKeys = {
  meetings: {
    all: () => ["meetings"] as const,
    list: () => [...queryKeys.meetings.all(), "list"] as const,
    detail: (id: string) => [...queryKeys.meetings.all(), id] as const,
    transcript: (id: string) =>
      [...queryKeys.meetings.all(), id, "transcript"] as const,
  },
} as const;
```

- [ ] **Step 3: Commit**

```bash
git add src/shared/utils/action-result.ts src/shared/constants/query-keys.ts
git commit -m "feat: add action-result helpers and query key constants"
```

---

## Task 8: Create Meeting Types

**Files:**
- Create: `src/app/_services/meetings/types/index.ts`

- [ ] **Step 1: Write Zod schemas and TypeScript types**

Create `src/app/_services/meetings/types/index.ts`:

```ts
import { z } from "zod";

// ── Meeting Status ─────────────────────────────────────────────────────
export const MeetingStatus = {
  SCHEDULED: "scheduled",
  LIVE: "live",
  CLOSED: "closed",
} as const;
export type MeetingStatus = (typeof MeetingStatus)[keyof typeof MeetingStatus];

// ── Create Meeting ─────────────────────────────────────────────────────
export const CreateMeetingSchema = z.object({
  title: z.string().min(1, "Title is required"),
  date: z.string().min(1, "Date is required"),
  scheduledAt: z.date().optional(),
  agenda: z.string().optional(),
  notes: z.string().optional(),
  attendees: z.string().optional(),
  actionItems: z.string().optional(),
  tags: z.string().optional(),
});
export type CreateMeetingInput = z.infer<typeof CreateMeetingSchema>;

// ── Update Meeting ─────────────────────────────────────────────────────
export const UpdateMeetingSchema = z.object({
  title: z.string().min(1).optional(),
  date: z.string().min(1).optional(),
  agenda: z.string().optional(),
  notes: z.string().optional(),
  attendees: z.string().optional(),
  actionItems: z.string().optional(),
  tags: z.string().optional(),
  transcriptText: z.string().optional(),
});
export type UpdateMeetingInput = z.infer<typeof UpdateMeetingSchema>;

// ── Transcript Append ──────────────────────────────────────────────────
export const AppendTranscriptSchema = z.object({
  meetingId: z.string().min(1),
  text: z.string().min(1),
});
export type AppendTranscriptInput = z.infer<typeof AppendTranscriptSchema>;

// ── Meeting with author ────────────────────────────────────────────────
export interface MeetingWithAuthor {
  id: string;
  authorId: string;
  authorName: string | null;
  title: string;
  date: string;
  status: MeetingStatus;
  scheduledAt: Date | null;
  startedAt: Date | null;
  endedAt: Date | null;
  agenda: string | null;
  notes: string | null;
  transcriptText: string | null;
  attendees: string | null;
  actionItems: string | null;
  tags: string | null;
  createdAt: Date;
  updatedAt: Date;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/_services/meetings/types/
git commit -m "feat: add meeting Zod schemas and types"
```

---

## Task 9: Create Meeting Repository

**Files:**
- Create: `src/app/_services/meetings/services/meetings.repository.ts`

- [ ] **Step 1: Write the repository**

Create `src/app/_services/meetings/services/meetings.repository.ts`:

```ts
import { eq, desc } from "drizzle-orm";
import { db } from "@core/database";
import { meetingNotes, users } from "@core/database/schema";
import type { MeetingNote } from "@core/database/schema";
import type {
  CreateMeetingInput,
  UpdateMeetingInput,
  MeetingWithAuthor,
} from "../types";

async function findById(id: string): Promise<MeetingNote | undefined> {
  const rows = await db
    .select()
    .from(meetingNotes)
    .where(eq(meetingNotes.id, id))
    .limit(1);
  return rows[0];
}

async function findByIdWithAuthor(
  id: string,
): Promise<MeetingWithAuthor | undefined> {
  const rows = await db
    .select({
      id: meetingNotes.id,
      authorId: meetingNotes.authorId,
      authorName: users.username,
      title: meetingNotes.title,
      date: meetingNotes.date,
      status: meetingNotes.status,
      scheduledAt: meetingNotes.scheduledAt,
      startedAt: meetingNotes.startedAt,
      endedAt: meetingNotes.endedAt,
      agenda: meetingNotes.agenda,
      notes: meetingNotes.notes,
      transcriptText: meetingNotes.transcriptText,
      attendees: meetingNotes.attendees,
      actionItems: meetingNotes.actionItems,
      tags: meetingNotes.tags,
      createdAt: meetingNotes.createdAt,
      updatedAt: meetingNotes.updatedAt,
    })
    .from(meetingNotes)
    .leftJoin(users, eq(meetingNotes.authorId, users.id))
    .where(eq(meetingNotes.id, id))
    .limit(1);
  return rows[0];
}

async function findAll(): Promise<MeetingWithAuthor[]> {
  return db
    .select({
      id: meetingNotes.id,
      authorId: meetingNotes.authorId,
      authorName: users.username,
      title: meetingNotes.title,
      date: meetingNotes.date,
      status: meetingNotes.status,
      scheduledAt: meetingNotes.scheduledAt,
      startedAt: meetingNotes.startedAt,
      endedAt: meetingNotes.endedAt,
      agenda: meetingNotes.agenda,
      notes: meetingNotes.notes,
      transcriptText: meetingNotes.transcriptText,
      attendees: meetingNotes.attendees,
      actionItems: meetingNotes.actionItems,
      tags: meetingNotes.tags,
      createdAt: meetingNotes.createdAt,
      updatedAt: meetingNotes.updatedAt,
    })
    .from(meetingNotes)
    .leftJoin(users, eq(meetingNotes.authorId, users.id))
    .orderBy(desc(meetingNotes.date));
}

async function create(
  input: CreateMeetingInput & { authorId: string },
): Promise<MeetingNote> {
  const id = crypto.randomUUID();
  const rows = await db
    .insert(meetingNotes)
    .values({
      id,
      authorId: input.authorId,
      title: input.title,
      date: input.date,
      scheduledAt: input.scheduledAt,
      agenda: input.agenda,
      notes: input.notes ?? "",
      attendees: input.attendees,
      actionItems: input.actionItems,
      tags: input.tags,
      status: input.scheduledAt ? "scheduled" : "closed",
    })
    .returning();
  return rows[0];
}

async function update(
  id: string,
  input: UpdateMeetingInput,
): Promise<MeetingNote> {
  const rows = await db
    .update(meetingNotes)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(meetingNotes.id, id))
    .returning();
  return rows[0];
}

async function updateStatus(
  id: string,
  status: string,
  extra: Record<string, unknown> = {},
): Promise<MeetingNote> {
  const rows = await db
    .update(meetingNotes)
    .set({ status, updatedAt: new Date(), ...extra })
    .where(eq(meetingNotes.id, id))
    .returning();
  return rows[0];
}

async function appendTranscript(
  id: string,
  text: string,
): Promise<MeetingNote> {
  const meeting = await findById(id);
  if (!meeting) throw new Error("Meeting not found");
  const current = meeting.transcriptText ?? "";
  const updated = current ? `${current}\n\n${text}` : text;
  const rows = await db
    .update(meetingNotes)
    .set({ transcriptText: updated, updatedAt: new Date() })
    .where(eq(meetingNotes.id, id))
    .returning();
  return rows[0];
}

export const meetingsRepository = {
  findById,
  findByIdWithAuthor,
  findAll,
  create,
  update,
  updateStatus,
  appendTranscript,
};
```

- [ ] **Step 2: Commit**

```bash
git add src/app/_services/meetings/services/meetings.repository.ts
git commit -m "feat: add meetings repository with Drizzle queries"
```

---

## Task 10: Create Meeting Service

**Files:**
- Create: `src/app/_services/meetings/services/meetings.service.ts`
- Create: `src/app/_services/meetings/services/index.ts`
- Create: `src/app/_services/meetings/index.ts`

- [ ] **Step 1: Write the service**

Create `src/app/_services/meetings/services/meetings.service.ts`:

```ts
import { meetingsRepository } from "./meetings.repository";
import type {
  CreateMeetingInput,
  UpdateMeetingInput,
  MeetingWithAuthor,
} from "../types";
import type { MeetingNote } from "@core/database/schema";

async function getAllMeetings(): Promise<MeetingWithAuthor[]> {
  return meetingsRepository.findAll();
}

async function getMeetingById(id: string): Promise<MeetingWithAuthor> {
  const meeting = await meetingsRepository.findByIdWithAuthor(id);
  if (!meeting) throw new Error("Meeting not found");
  return meeting;
}

async function createMeeting(
  input: CreateMeetingInput,
  authorId: string,
): Promise<MeetingNote> {
  return meetingsRepository.create({ ...input, authorId });
}

async function startMeeting(id: string): Promise<MeetingNote> {
  const meeting = await meetingsRepository.findById(id);
  if (!meeting) throw new Error("Meeting not found");
  if (meeting.status !== "scheduled" && meeting.status !== "closed") {
    throw new Error(`Cannot start meeting in status: ${meeting.status}`);
  }
  return meetingsRepository.updateStatus(id, "live", {
    startedAt: new Date(),
  });
}

async function endMeeting(id: string): Promise<MeetingNote> {
  const meeting = await meetingsRepository.findById(id);
  if (!meeting) throw new Error("Meeting not found");
  if (meeting.status !== "live") {
    throw new Error(`Cannot end meeting in status: ${meeting.status}`);
  }
  return meetingsRepository.updateStatus(id, "closed", {
    endedAt: new Date(),
  });
}

async function updateMeeting(
  id: string,
  input: UpdateMeetingInput,
): Promise<MeetingNote> {
  return meetingsRepository.update(id, input);
}

async function appendToTranscript(
  id: string,
  text: string,
): Promise<MeetingNote> {
  return meetingsRepository.appendTranscript(id, text);
}

export const meetingsService = {
  getAllMeetings,
  getMeetingById,
  createMeeting,
  startMeeting,
  endMeeting,
  updateMeeting,
  appendToTranscript,
};
```

- [ ] **Step 2: Write barrel exports**

Create `src/app/_services/meetings/services/index.ts`:

```ts
export { meetingsService } from "./meetings.service";
export { meetingsRepository } from "./meetings.repository";
```

Create `src/app/_services/meetings/index.ts`:

```ts
export { meetingsService } from "./services";
export type { MeetingWithAuthor, CreateMeetingInput, UpdateMeetingInput } from "./types";
```

- [ ] **Step 3: Commit**

```bash
git add src/app/_services/meetings/
git commit -m "feat: add meetings service layer"
```

---

## Task 11: Create Auth Helpers

**Files:**
- Create: `src/core/auth/privy.ts`
- Create: `src/core/auth/index.ts`
- Create: `src/app/_lib/auth.ts`

- [ ] **Step 1: Write Privy server client**

Create `src/core/auth/privy.ts`:

```ts
import { PrivyClient } from "@privy-io/server-auth";

export const privyClient = new PrivyClient(
  process.env.NEXT_PUBLIC_PRIVY_APP_ID!,
  process.env.PRIVY_APP_SECRET!,
);

export async function verifyAuthToken(token: string) {
  return privyClient.verifyAuthToken(token);
}
```

- [ ] **Step 2: Write auth barrel**

Create `src/core/auth/index.ts`:

```ts
export { privyClient, verifyAuthToken } from "./privy";
```

- [ ] **Step 3: Write requireAuth and requireChair**

Create `src/app/_lib/auth.ts`:

```ts
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyAuthToken } from "@core/auth";
import { db } from "@core/database";
import { users } from "@core/database/schema";
import { eq } from "drizzle-orm";

async function getOrCreateUser(privyDid: string) {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.privyDid, privyDid))
    .limit(1);

  if (existing[0]) return existing[0];

  const rows = await db
    .insert(users)
    .values({ id: crypto.randomUUID(), privyDid })
    .returning();
  return rows[0];
}

export async function getAuthUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("privy-token")?.value;
  if (!token) return null;

  try {
    const claims = await verifyAuthToken(token);
    const user = await getOrCreateUser(claims.userId);
    return { claims, user };
  } catch {
    return null;
  }
}

export async function requireAuth() {
  const auth = await getAuthUser();
  if (!auth) redirect("/");
  return auth;
}

export async function requireChair() {
  const auth = await requireAuth();
  // For the prototype, any authenticated user can act as Chair.
  // In production, check memberRoles for chair/council_member role.
  return auth;
}
```

- [ ] **Step 4: Commit**

```bash
git add src/core/auth/ src/app/_lib/auth.ts
git commit -m "feat: add auth helpers (requireAuth, requireChair)"
```

---

## Task 12: Create Server Actions

**Files:**
- Create: `src/app/_actions/meetings.ts`

- [ ] **Step 1: Write server actions**

Create `src/app/_actions/meetings.ts`:

```ts
"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, requireChair } from "@/app/_lib/auth";
import { meetingsService } from "@services/meetings";
import { actionSuccess, actionError } from "@shared/utils/action-result";
import type { ActionResult } from "@shared/utils/action-result";
import type {
  CreateMeetingInput,
  UpdateMeetingInput,
  MeetingWithAuthor,
} from "@services/meetings/types";
import type { MeetingNote } from "@core/database/schema";

export async function getMeetings(): Promise<MeetingWithAuthor[]> {
  await requireAuth();
  return meetingsService.getAllMeetings();
}

export async function getMeetingById(
  id: string,
): Promise<MeetingWithAuthor> {
  await requireAuth();
  return meetingsService.getMeetingById(id);
}

export async function createMeeting(
  input: CreateMeetingInput,
): Promise<ActionResult<MeetingNote>> {
  try {
    const { user } = await requireAuth();
    const meeting = await meetingsService.createMeeting(input, user.id);
    revalidatePath("/meeting-notes");
    return actionSuccess(meeting);
  } catch (e) {
    return actionError(e instanceof Error ? e.message : "Failed to create meeting");
  }
}

export async function startMeeting(
  id: string,
): Promise<ActionResult<MeetingNote>> {
  try {
    await requireChair();
    const meeting = await meetingsService.startMeeting(id);
    revalidatePath("/meeting-notes");
    revalidatePath(`/meeting/${id}/live`);
    return actionSuccess(meeting);
  } catch (e) {
    return actionError(e instanceof Error ? e.message : "Failed to start meeting");
  }
}

export async function endMeeting(
  id: string,
): Promise<ActionResult<MeetingNote>> {
  try {
    await requireChair();
    const meeting = await meetingsService.endMeeting(id);
    revalidatePath("/meeting-notes");
    revalidatePath(`/meeting/${id}/live`);
    revalidatePath(`/meeting/${id}`);
    return actionSuccess(meeting);
  } catch (e) {
    return actionError(e instanceof Error ? e.message : "Failed to end meeting");
  }
}

export async function appendToTranscript(
  id: string,
  text: string,
): Promise<ActionResult<MeetingNote>> {
  try {
    await requireChair();
    const meeting = await meetingsService.appendToTranscript(id, text);
    return actionSuccess(meeting);
  } catch (e) {
    return actionError(e instanceof Error ? e.message : "Failed to append transcript");
  }
}

export async function updateMeeting(
  id: string,
  input: UpdateMeetingInput,
): Promise<ActionResult<MeetingNote>> {
  try {
    const { user } = await requireAuth();
    const meeting = await meetingsService.updateMeeting(id, input);
    revalidatePath(`/meeting/${id}`);
    revalidatePath("/meeting-notes");
    return actionSuccess(meeting);
  } catch (e) {
    return actionError(e instanceof Error ? e.message : "Failed to update meeting");
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/_actions/meetings.ts
git commit -m "feat: add meeting server actions with RBAC gating"
```

---

## Task 13: Create React Query Hooks

**Files:**
- Create: `src/shared/hooks/useAuthReady.ts`
- Create: `src/shared/hooks/useMeetings.ts`

- [ ] **Step 1: Write useAuthReady**

Create `src/shared/hooks/useAuthReady.ts`:

```ts
"use client";

import { usePrivy } from "@privy-io/react-auth";

export function useAuthReady(): boolean {
  const { ready, authenticated } = usePrivy();
  return ready && authenticated;
}
```

- [ ] **Step 2: Write meeting hooks**

Create `src/shared/hooks/useMeetings.ts`:

```ts
"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthReady } from "./useAuthReady";
import { queryKeys } from "@shared/constants/query-keys";
import {
  getMeetings,
  getMeetingById,
  createMeeting,
  startMeeting,
  endMeeting,
  appendToTranscript,
  updateMeeting,
} from "@actions/meetings";
import type { CreateMeetingInput, UpdateMeetingInput } from "@services/meetings/types";

export function useMeetings() {
  const authReady = useAuthReady();
  return useQuery({
    queryKey: queryKeys.meetings.list(),
    queryFn: () => getMeetings() as Promise<any[]>,
    enabled: authReady,
    staleTime: 1000 * 60,
  });
}

export function useMeeting(id: string) {
  const authReady = useAuthReady();
  return useQuery({
    queryKey: queryKeys.meetings.detail(id),
    queryFn: () => getMeetingById(id) as Promise<any>,
    enabled: authReady && !!id,
    staleTime: 1000 * 30,
  });
}

export function useCreateMeeting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateMeetingInput) => createMeeting(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all() });
    },
  });
}

export function useStartMeeting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => startMeeting(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all() });
      queryClient.invalidateQueries({
        queryKey: queryKeys.meetings.detail(id),
      });
    },
  });
}

export function useEndMeeting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => endMeeting(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all() });
      queryClient.invalidateQueries({
        queryKey: queryKeys.meetings.detail(id),
      });
    },
  });
}

export function useAppendTranscript() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) =>
      appendToTranscript(id, text),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.meetings.detail(variables.id),
      });
    },
  });
}

export function useUpdateMeeting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateMeetingInput;
    }) => updateMeeting(id, input),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all() });
      queryClient.invalidateQueries({
        queryKey: queryKeys.meetings.detail(variables.id),
      });
    },
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add src/shared/hooks/
git commit -m "feat: add React Query hooks for meetings"
```

---

## Task 14: Create Providers and Layout

**Files:**
- Create: `src/app/_providers/privy-provider.tsx`
- Modify: `src/app/layout.tsx`
- Create: `src/app/(platform)/layout.tsx`

- [ ] **Step 1: Write providers**

Create `src/app/_providers/privy-provider.tsx`:

```tsx
"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PrivyProvider } from "@privy-io/react-auth";
import { useState, type ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <PrivyProvider
        appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID!}
        config={{
          loginMethods: ["wallet", "email", "google"],
          appearance: { theme: "dark" },
        }}
      >
        {children}
      </PrivyProvider>
    </QueryClientProvider>
  );
}
```

- [ ] **Step 2: Update root layout**

Replace `src/app/layout.tsx`:

```tsx
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/app/_providers/privy-provider";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Meeting Mode — FWTX DAO",
  description: "Live meeting governance for FWTX DAO",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

- [ ] **Step 3: Write platform layout with auth guard**

Create `src/app/(platform)/layout.tsx`:

```tsx
import { getAuthUser } from "@/app/_lib/auth";
import { redirect } from "next/navigation";

export default async function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuthUser();
  if (!auth) redirect("/");

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <nav className="border-b border-gray-800 px-6 py-4">
        <div className="flex items-center justify-between max-w-6xl mx-auto">
          <a href="/meeting-notes" className="text-lg font-bold">
            Meeting Mode
          </a>
          <div className="flex gap-4 text-sm">
            <a href="/meeting-notes" className="hover:text-white">
              Meetings
            </a>
          </div>
        </div>
      </nav>
      <main className="max-w-6xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add src/app/layout.tsx src/app/_providers/ src/app/\(platform\)/layout.tsx
git commit -m "feat: add providers, root layout, and platform auth layout"
```

---

## Task 15: Create Meeting List Page

**Files:**
- Create: `src/app/(platform)/meeting-notes/page.tsx`
- Create: `src/app/(platform)/page.tsx`

- [ ] **Step 1: Write meeting list page**

Create `src/app/(platform)/meeting-notes/page.tsx`:

```tsx
"use client";

import { useMeetings } from "@shared/hooks/useMeetings";
import { usePrivy } from "@privy-io/react-auth";
import Link from "next/link";

const statusBadge: Record<string, string> = {
  scheduled: "bg-blue-900 text-blue-300",
  live: "bg-green-900 text-green-300 animate-pulse",
  closed: "bg-gray-800 text-gray-400",
};

export default function MeetingNotesPage() {
  const { data: meetings, isLoading } = useMeetings();
  const { authenticated, login } = usePrivy();

  if (!authenticated) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <h1 className="text-2xl font-bold mb-4">Meeting Mode</h1>
        <p className="text-gray-400 mb-6">
          Connect your wallet to view meetings.
        </p>
        <button
          onClick={() => login()}
          className="bg-white text-black px-6 py-2 rounded-lg font-medium hover:bg-gray-200"
        >
          Sign In
        </button>
      </div>
    );
  }

  if (isLoading) {
    return <div className="text-gray-400">Loading meetings...</div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold">Meetings</h1>
        <Link
          href="/meeting-notes/new"
          className="bg-white text-black px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-200"
        >
          New Meeting
        </Link>
      </div>

      {!meetings?.length ? (
        <p className="text-gray-500">No meetings yet.</p>
      ) : (
        <div className="space-y-3">
          {meetings.map((meeting: any) => (
            <div
              key={meeting.id}
              className="border border-gray-800 rounded-lg p-4 hover:border-gray-600 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span
                    className={`px-2 py-1 rounded text-xs font-medium ${statusBadge[meeting.status] ?? statusBadge.closed}`}
                  >
                    {meeting.status}
                  </span>
                  <Link
                    href={
                      meeting.status === "live"
                        ? `/meeting/${meeting.id}/live`
                        : `/meeting/${meeting.id}`
                    }
                    className="font-medium hover:underline"
                  >
                    {meeting.title}
                  </Link>
                </div>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <span>{meeting.date}</span>
                  {meeting.status === "live" && (
                    <Link
                      href={`/meeting/${meeting.id}/live`}
                      className="bg-green-700 text-green-100 px-3 py-1 rounded text-xs font-medium hover:bg-green-600"
                    >
                      Join
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Write landing page that redirects**

Create `src/app/(platform)/page.tsx`:

```tsx
import { redirect } from "next/navigation";

export default function Home() {
  redirect("/meeting-notes");
}
```

- [ ] **Step 3: Commit**

```bash
git add "src/app/(platform)/meeting-notes/page.tsx" "src/app/(platform)/page.tsx"
git commit -m "feat: add meeting list page with status badges and Join button"
```

---

## Task 16: Create New Meeting Page

**Files:**
- Create: `src/app/(platform)/meeting-notes/new/page.tsx`

- [ ] **Step 1: Write new meeting form**

Create `src/app/(platform)/meeting-notes/new/page.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCreateMeeting } from "@shared/hooks/useMeetings";

export default function NewMeetingPage() {
  const router = useRouter();
  const createMeeting = useCreateMeeting();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [agenda, setAgenda] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const result = await createMeeting.mutateAsync({
      title,
      date,
      agenda: agenda || undefined,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
    });
    if (result.success) {
      router.push(`/meeting/${result.data.id}/live`);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-8">Schedule a Meeting</h1>
      <form onSubmit={handleSubmit} className="space-y-6 max-w-lg">
        <div>
          <label className="block text-sm font-medium mb-2">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2 text-white"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2 text-white"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">
            Scheduled Start Time (optional)
          </label>
          <input
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2 text-white"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">
            Agenda (optional)
          </label>
          <textarea
            value={agenda}
            onChange={(e) => setAgenda(e.target.value)}
            rows={6}
            className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2 text-white"
          />
        </div>
        <button
          type="submit"
          disabled={createMeeting.isPending}
          className="bg-white text-black px-6 py-2 rounded-lg font-medium hover:bg-gray-200 disabled:opacity-50"
        >
          {createMeeting.isPending ? "Creating..." : "Create Meeting"}
        </button>
      </form>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add "src/app/(platform)/meeting-notes/new/page.tsx"
git commit -m "feat: add new meeting form page"
```

---

## Task 17: Create Live Meeting Page

**Files:**
- Create: `src/app/(platform)/meeting/[id]/live/page.tsx`

- [ ] **Step 1: Write the three-state live meeting page**

Create `src/app/(platform)/meeting/[id]/live/page.tsx`:

```tsx
"use client";

import { use, useState, useEffect, useCallback, useRef } from "react";
import { useMeeting, useStartMeeting, useEndMeeting, useAppendTranscript } from "@shared/hooks/useMeetings";
import Link from "next/link";

export default function LiveMeetingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: meeting, isLoading } = useMeeting(id);
  const startMutation = useStartMeeting();
  const endMutation = useEndMeeting();
  const appendMutation = useAppendTranscript();

  const [transcriptDraft, setTranscriptDraft] = useState("");
  const [lastSaved, setLastSaved] = useState<string>("");
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  // Sync transcript draft from server when meeting loads or changes
  useEffect(() => {
    if (meeting?.transcriptText && !transcriptDraft) {
      setTranscriptDraft(meeting.transcriptText);
    }
  }, [meeting?.transcriptText]);

  // Debounced auto-save (5 seconds)
  const save = useCallback(() => {
    if (!transcriptDraft || !meeting) return;
    const serverText = meeting.transcriptText ?? "";
    if (transcriptDraft === serverText) return;

    // Only send the diff (new text appended)
    const newText = transcriptDraft.slice(serverText.length);
    if (newText) {
      appendMutation.mutate({ id, text: newText });
      setLastSaved(new Date().toLocaleTimeString());
    }
  }, [transcriptDraft, meeting, id, appendMutation]);

  useEffect(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(save, 5000);
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [transcriptDraft, save]);

  if (isLoading) {
    return <div className="text-gray-400">Loading meeting...</div>;
  }

  if (!meeting) {
    return <div className="text-red-400">Meeting not found.</div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <Link
            href="/meeting-notes"
            className="text-sm text-gray-500 hover:text-white mb-2 inline-block"
          >
            &larr; Back to meetings
          </Link>
          <h1 className="text-2xl font-bold">{meeting.title}</h1>
          <p className="text-gray-500 text-sm mt-1">{meeting.date}</p>
        </div>
        <div className="flex items-center gap-3">
          {meeting.status === "scheduled" && (
            <button
              onClick={() => startMutation.mutate(id)}
              disabled={startMutation.isPending}
              className="bg-green-700 text-green-100 px-6 py-2 rounded-lg font-medium hover:bg-green-600 disabled:opacity-50"
            >
              {startMutation.isPending ? "Starting..." : "Start Meeting"}
            </button>
          )}
          {meeting.status === "live" && (
            <button
              onClick={() => endMutation.mutate(id)}
              disabled={endMutation.isPending}
              className="bg-red-700 text-red-100 px-6 py-2 rounded-lg font-medium hover:bg-red-600 disabled:opacity-50"
            >
              {endMutation.isPending ? "Ending..." : "End Meeting"}
            </button>
          )}
        </div>
      </div>

      {meeting.status === "scheduled" && (
        <div className="border border-gray-800 rounded-lg p-8 text-center">
          <p className="text-gray-400 text-lg">Meeting is scheduled.</p>
          <p className="text-gray-500 text-sm mt-2">
            Press Start Meeting when ready to begin.
          </p>
        </div>
      )}

      {meeting.status === "live" && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-semibold">Live Transcript</h2>
            <span className="text-xs text-gray-500">
              {lastSaved ? `Last saved: ${lastSaved}` : "Auto-saves every 5s"}
            </span>
          </div>
          <textarea
            value={transcriptDraft}
            onChange={(e) => setTranscriptDraft(e.target.value)}
            className="w-full h-[60vh] bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white font-mono text-sm resize-none"
            placeholder="Start typing notes..."
          />
        </div>
      )}

      {meeting.status === "closed" && (
        <div>
          <div className="border border-gray-800 rounded-lg p-8 text-center mb-8">
            <p className="text-gray-400 text-lg">
              This meeting has ended.
            </p>
            <Link
              href={`/meeting/${id}`}
              className="text-sm text-white hover:underline mt-2 inline-block"
            >
              View meeting details &rarr;
            </Link>
          </div>
          {meeting.transcriptText && (
            <div>
              <h2 className="text-lg font-semibold mb-2">Transcript</h2>
              <pre className="bg-gray-900 border border-gray-700 rounded-lg p-4 text-sm text-gray-300 whitespace-pre-wrap">
                {meeting.transcriptText}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add "src/app/(platform)/meeting/[id]/live/page.tsx"
git commit -m "feat: add three-state live meeting page with auto-save transcript"
```

---

## Task 18: Create Meeting Detail Page

**Files:**
- Create: `src/app/(platform)/meeting/[id]/page.tsx`

- [ ] **Step 1: Write meeting detail page**

Create `src/app/(platform)/meeting/[id]/page.tsx`:

```tsx
"use client";

import { use } from "react";
import Link from "next/link";
import { useMeeting } from "@shared/hooks/useMeetings";

export default function MeetingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: meeting, isLoading } = useMeeting(id);

  if (isLoading) return <div className="text-gray-400">Loading...</div>;
  if (!meeting) return <div className="text-red-400">Meeting not found.</div>;

  return (
    <div>
      <Link
        href="/meeting-notes"
        className="text-sm text-gray-500 hover:text-white mb-4 inline-block"
      >
        &larr; Back to meetings
      </Link>

      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{meeting.title}</h1>
        {meeting.status === "live" && (
          <Link
            href={`/meeting/${id}/live`}
            className="bg-green-700 text-green-100 px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-600"
          >
            Join Live Session
          </Link>
        )}
      </div>

      <div className="grid gap-6">
        <div className="border border-gray-800 rounded-lg p-4">
          <p className="text-xs text-gray-500 mb-1">Date</p>
          <p>{meeting.date}</p>
        </div>

        {meeting.agenda && (
          <div className="border border-gray-800 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Agenda</p>
            <p className="whitespace-pre-wrap">{meeting.agenda}</p>
          </div>
        )}

        {meeting.transcriptText && (
          <div className="border border-gray-800 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Transcript</p>
            <pre className="whitespace-pre-wrap text-sm">{meeting.transcriptText}</pre>
          </div>
        )}

        {meeting.notes && (
          <div className="border border-gray-800 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Notes</p>
            <p className="whitespace-pre-wrap">{meeting.notes}</p>
          </div>
        )}

        {meeting.actionItems && (
          <div className="border border-gray-800 rounded-lg p-4">
            <p className="text-xs text-gray-500 mb-1">Action Items</p>
            <p className="whitespace-pre-wrap">{meeting.actionItems}</p>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add "src/app/(platform)/meeting/[id]/page.tsx"
git commit -m "feat: add meeting detail page"
```

---

## Task 19: Smoke Test

- [ ] **Step 1: Verify the build compiles**

```bash
bun run build
```

Fix any TypeScript or build errors.

- [ ] **Step 2: Start the dev server**

```bash
bun run dev
```

- [ ] **Step 3: Test Phase 1 flow**

1. Open the app in a browser. Sign in with Privy.
2. Navigate to Meetings list. Confirm empty state shows.
3. Click "New Meeting". Fill out title and date. Submit.
4. Confirm redirect to the live page. Status should show "scheduled" with a Start Meeting button.
5. Click Start Meeting. Status changes to "live". Textarea appears.
6. Type some text. Wait 5 seconds. Reload the page. Confirm text persists.
7. Click End Meeting. Status changes to "closed" with link to detail page.
8. Navigate to detail page. Confirm transcript content is visible.

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "chore: verify build and fix any issues"
```
