import { eq, desc } from "drizzle-orm";
import { db } from "@core/database";
import { meetingNotes, users } from "@core/database/schema";
import type { MeetingNote } from "@core/database/schema";
import type {
  CreateMeetingInput,
  UpdateMeetingInput,
  MeetingWithAuthor,
  MeetingStatus,
} from "../types";

async function findById(id: string): Promise<MeetingNote | undefined> {
  const rows = await db
    .select()
    .from(meetingNotes)
    .where(eq(meetingNotes.id, id))
    .limit(1);
  return rows[0];
}

const meetingSelectFields = {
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
} as const;

async function findByIdWithAuthor(
  id: string,
): Promise<MeetingWithAuthor | undefined> {
  const rows = await db
    .select(meetingSelectFields)
    .from(meetingNotes)
    .leftJoin(users, eq(meetingNotes.authorId, users.id))
    .where(eq(meetingNotes.id, id))
    .limit(1);
  return rows[0] as MeetingWithAuthor | undefined;
}

async function findAll(): Promise<MeetingWithAuthor[]> {
  const rows = await db
    .select(meetingSelectFields)
    .from(meetingNotes)
    .leftJoin(users, eq(meetingNotes.authorId, users.id))
    .orderBy(desc(meetingNotes.date));
  return rows as MeetingWithAuthor[];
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
