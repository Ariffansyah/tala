"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { roomPath } from "@/lib/readings";
import type { Room } from "@/lib/useRoom";
import { Fold } from "./Fold";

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
    <Fold title="Whole room too loud?" note="Ask everyone at once, without a name.">
      <p className="text-sm text-muted" aria-live="polite">
        {message ?? "A wave runs over the paper on the room screen. Nobody sees who asked."}
      </p>
      <button
        type="button"
        className="btn"
        disabled={busy || wait > 0}
        onClick={() => void send()}
      >
        {wait > 0 ? `Ready again in ${wait}s` : "Send a silent nudge"}
      </button>
      <Link
        href={`${roomPath(code)}/kiosk`}
        className="link inline-flex min-h-11 items-center justify-self-start text-sm"
      >
        See the room screen
      </Link>
    </Fold>
  );
}
