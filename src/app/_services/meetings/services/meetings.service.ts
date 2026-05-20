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
