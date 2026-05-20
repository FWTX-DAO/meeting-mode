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
import type {
  CreateMeetingInput,
  UpdateMeetingInput,
} from "@services/meetings/types";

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
