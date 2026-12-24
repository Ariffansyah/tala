"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Room } from "@/lib/useRoom";

export function Nudge({ code, room }: { code: string; room: Room }) {
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const send = async () => {
    setBusy(true);
    const result = await room.nudge();
    setMessage(result.message);
    setWait(result.retryAfter);
    setBusy(false);
  };

  return (
    <section aria-labelledby="nudge-title" className="grid gap-4">
      <div>
        <h2 id="nudge-title" className="title text-2xl">
          Whole room too loud?
        </h2>
        <p className="mt-1 text-sm text-muted" aria-live="polite">
          {message ?? "Send a soft pulse to the room screen. Nobody sees who asked."}
        </p>
      </div>
      <button
        type="button"
        className="btn"
        disabled={busy || wait > 0}
        onClick={() => void send()}
      >
        {wait > 0 ? `Ready again in ${wait}s` : "Send a silent nudge"}
      </button>
      <Link
        href={`/room/${code}/kiosk`}
        className="link -my-2 inline-flex min-h-11 items-center justify-self-start text-sm"
      >
        See the room screen
      </Link>
    </section>
  );
}
