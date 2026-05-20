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
    return actionError(
      e instanceof Error ? e.message : "Failed to create meeting",
    );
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
    return actionError(
      e instanceof Error ? e.message : "Failed to start meeting",
    );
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
    return actionError(
      e instanceof Error ? e.message : "Failed to end meeting",
    );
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
    return actionError(
      e instanceof Error ? e.message : "Failed to append transcript",
    );
  }
}

export async function updateMeeting(
  id: string,
  input: UpdateMeetingInput,
): Promise<ActionResult<MeetingNote>> {
  try {
    await requireAuth();
    const meeting = await meetingsService.updateMeeting(id, input);
    revalidatePath(`/meeting/${id}`);
    revalidatePath("/meeting-notes");
    return actionSuccess(meeting);
  } catch (e) {
    return actionError(
      e instanceof Error ? e.message : "Failed to update meeting",
    );
  }
}
