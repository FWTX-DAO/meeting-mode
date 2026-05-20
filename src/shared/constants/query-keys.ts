export const queryKeys = {
  meetings: {
    all: () => ["meetings"] as const,
    list: () => [...queryKeys.meetings.all(), "list"] as const,
    detail: (id: string) => [...queryKeys.meetings.all(), id] as const,
    transcript: (id: string) =>
      [...queryKeys.meetings.all(), id, "transcript"] as const,
  },
} as const;
