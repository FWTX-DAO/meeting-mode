"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCreateMeeting } from "@shared/hooks/useMeetings";

export default function NewMeetingPage() {
  const router = useRouter();
  const createMeeting = useCreateMeeting();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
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
