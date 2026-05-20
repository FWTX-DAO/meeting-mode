import {
  text,
  integer,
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
// Original columns from dao-platform + 8 Meeting Mode extensions.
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

    // Meeting Mode extensions
    status: text("status").notNull().default("closed"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    qrToken: text("qr_token"),
    transcriptText: text("transcript_text").default(""),
    audioCid: text("audio_cid"),
    recordingConsent: jsonb("recording_consent")
      .$type<{
        recorded: boolean;
        consentedUserIds: string[];
        optedOutUserIds: string[];
      }>()
      .default({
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

export const meetingNotesRelations = relations(
  meetingNotes,
  ({ one, many }) => ({
    author: one(users, {
      fields: [meetingNotes.authorId],
      references: [users.id],
    }),
    attendees: many(meetingAttendees),
    agendas: many(meetingAgendas),
    motions: many(meetingMotions),
  }),
);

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
    checkInMethod: text("check_in_method").notNull(),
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
export type AgendaItem = {
  position: number;
  type: "discussion" | "main_motion" | "information" | "report";
  title: string;
  body: string;
  timeAllocationMinutes: number;
  sourceRefs: { forumPostIds: string[]; projectIds: string[] };
  priorityScore: number;
};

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
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    options: jsonb("options").notNull().$type<string[]>().default(["Yes", "No"]),
    quorumPct: integer("quorum_pct").notNull().default(33),
    thresholdPct: integer("threshold_pct").notNull().default(51),
    voteWindowHours: integer("vote_window_hours").notNull().default(72),
    budgetLineCents: integer("budget_line_cents"),
    transcriptAnchor: text("transcript_anchor"),
    status: text("status").notNull().default("draft"),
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
