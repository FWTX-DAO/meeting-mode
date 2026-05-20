"use client";

import { use, useState, useEffect, useCallback, useRef } from "react";
import {
  useMeeting,
  useStartMeeting,
  useEndMeeting,
  useAppendTranscript,
} from "@shared/hooks/useMeetings";
import Link from "next/link";

export default function LiveMeetingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: meeting, isLoading } = useMeeting(id);
  const startMutation = useStartMeeting();
  const endMutation = useEndMeeting();
  const appendMutation = useAppendTranscript();

  const [transcriptDraft, setTranscriptDraft] = useState("");
  const [lastSaved, setLastSaved] = useState<string>("");
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (meeting?.transcriptText && !transcriptDraft) {
      setTranscriptDraft(meeting.transcriptText);
    }
  }, [meeting?.transcriptText]);

  const save = useCallback(() => {
    if (!transcriptDraft || !meeting) return;
    const serverText = meeting.transcriptText ?? "";
    if (transcriptDraft === serverText) return;
    const newText = transcriptDraft.slice(serverText.length);
    if (newText) {
      appendMutation.mutate({ id, text: newText });
      setLastSaved(new Date().toLocaleTimeString());
    }
  }, [transcriptDraft, meeting, id, appendMutation]);

  useEffect(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(save, 5000);
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [transcriptDraft, save]);

  if (isLoading) {
    return <div className="text-gray-400">Loading meeting...</div>;
  }

  if (!meeting) {
    return <div className="text-red-400">Meeting not found.</div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <Link
            href="/meeting-notes"
            className="text-sm text-gray-500 hover:text-white mb-2 inline-block"
          >
            &larr; Back to meetings
          </Link>
          <h1 className="text-2xl font-bold">{meeting.title}</h1>
          <p className="text-gray-500 text-sm mt-1">{meeting.date}</p>
        </div>
        <div className="flex items-center gap-3">
          {meeting.status === "scheduled" && (
            <button
              onClick={() => startMutation.mutate(id)}
              disabled={startMutation.isPending}
              className="bg-green-700 text-green-100 px-6 py-2 rounded-lg font-medium hover:bg-green-600 disabled:opacity-50"
            >
              {startMutation.isPending ? "Starting..." : "Start Meeting"}
            </button>
          )}
          {meeting.status === "live" && (
            <button
              onClick={() => endMutation.mutate(id)}
              disabled={endMutation.isPending}
              className="bg-red-700 text-red-100 px-6 py-2 rounded-lg font-medium hover:bg-red-600 disabled:opacity-50"
            >
              {endMutation.isPending ? "Ending..." : "End Meeting"}
            </button>
          )}
        </div>
      </div>

      {meeting.status === "scheduled" && (
        <div className="border border-gray-800 rounded-lg p-8 text-center">
          <p className="text-gray-400 text-lg">Meeting is scheduled.</p>
          <p className="text-gray-500 text-sm mt-2">
            Press Start Meeting when ready to begin.
          </p>
        </div>
      )}

      {meeting.status === "live" && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-semibold">Live Transcript</h2>
            <span className="text-xs text-gray-500">
              {lastSaved ? `Last saved: ${lastSaved}` : "Auto-saves every 5s"}
            </span>
          </div>
          <textarea
            value={transcriptDraft}
            onChange={(e) => setTranscriptDraft(e.target.value)}
            className="w-full h-[60vh] bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white font-mono text-sm resize-none"
            placeholder="Start typing notes..."
          />
        </div>
      )}

      {meeting.status === "closed" && (
        <div>
          <div className="border border-gray-800 rounded-lg p-8 text-center mb-8">
            <p className="text-gray-400 text-lg">This meeting has ended.</p>
            <Link
              href={`/meeting/${id}`}
              className="text-sm text-white hover:underline mt-2 inline-block"
            >
              View meeting details &rarr;
            </Link>
          </div>
          {meeting.transcriptText && (
            <div>
              <h2 className="text-lg font-semibold mb-2">Transcript</h2>
              <pre className="bg-gray-900 border border-gray-700 rounded-lg p-4 text-sm text-gray-300 whitespace-pre-wrap">
                {meeting.transcriptText}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
