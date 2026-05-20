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
