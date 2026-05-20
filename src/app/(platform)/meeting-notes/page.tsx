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
