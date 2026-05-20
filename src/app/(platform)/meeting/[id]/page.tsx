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
            <pre className="whitespace-pre-wrap text-sm">
              {meeting.transcriptText}
            </pre>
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
