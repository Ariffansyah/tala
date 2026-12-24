"use client";

import { useEffect, useState } from "react";
import type { Room } from "@/lib/useRoom";
import { useRoomScreen } from "@/lib/useRoomScreen";
import { Horizon } from "./Horizon";

export function RoomScreen({ code, room }: { code: string; room: Room }) {
  const { headline, levelOf, nudgedAt } = useRoomScreen(room);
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
    <section aria-labelledby="screen-title" className="room-screen">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="screen-title" className="text-lg font-medium">
          Room screen
        </h2>
        <a
          href={`/room/${code}/kiosk`}
          target="_blank"
          rel="noreferrer"
          className="link -my-3 py-3 text-sm"
        >
          Open full size
        </a>
      </div>
      <div
        aria-hidden="true"
        className="relative mt-3 aspect-video overflow-hidden rounded-lg border border-edge"
      >
        <p className="absolute top-4 left-4 max-w-[22ch] text-2xl leading-none font-medium tracking-tight text-balance">
          {headline}
        </p>
        <div className="absolute inset-x-0 bottom-0 h-3/5">
          <Horizon
            ids={room.plan.zones.map((zone) => zone.id)}
            levelOf={levelOf}
            nudgedAt={nudgedAt}
          />
        </div>
      </div>
      <p className="mt-3 text-sm text-muted" aria-live="polite">
        {message ??
          "This is what everyone sees. It warms up after 20 seconds of chatter, or you can send it a gentle pulse. Nobody sees who asked."}
      </p>
      <button
        type="button"
        className="btn mt-4 w-full"
        disabled={busy || wait > 0}
        onClick={() => void send()}
      >
        {wait > 0 ? `Ready again in ${wait}s` : "Send a silent nudge"}
      </button>
    </section>
  );
}
