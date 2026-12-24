"use client";

import { useState } from "react";
import { countdown, MINUTE_MS, minutesText } from "@/lib/clock";
import { sessionReport, type History } from "@/lib/history";
import type { Zone } from "@/lib/plan";
import { useNow } from "@/lib/useNow";
import type { useSession } from "@/lib/useSession";

const LENGTHS = [25, 50];

function Report({ history, zone, from, to }: { history: History | null; zone: Zone; from: number; to: number }) {
  const { Quiet, Murmur, Loud, measured } = sessionReport(history?.recent ?? [], zone.id, from, to);
  if (measured === 0)
    return (
      <p className="text-sm text-muted">
        No readings from {zone.name} in this time, so there is no noise report.
      </p>
    );
  const parts = [
    { name: "quiet", minutes: Quiet, tone: "bg-quiet" },
    { name: "low voices", minutes: Murmur, tone: "bg-murmur" },
    { name: "loud", minutes: Loud, tone: "bg-loud" },
  ].filter((part) => part.minutes > 0);
  return (
    <div>
      <div className="flex h-2.5 gap-0.5" aria-hidden="true">
        {parts.map(({ name, minutes, tone }) => (
          <span key={name} className={tone} style={{ flex: minutes }} />
        ))}
      </div>
      <p className="mt-2 text-sm text-muted">
        Of {measured} measured {measured === 1 ? "minute" : "minutes"}:{" "}
        {parts.map(({ name, minutes }) => `${minutes} ${name}`).join(", ")}.
      </p>
    </div>
  );
}

type Props = {
  zone: Zone;
  seated: boolean;
  timer: ReturnType<typeof useSession>;
  history: History | null;
  onLeave: () => void;
};

export function Seat({ zone, seated, timer, history, onLeave }: Props) {
  const [minutes, setMinutes] = useState(LENGTHS[0]);
  const now = useNow(1000);
  const { session, begin, end } = timer;
  const endsAt = session ? session.startedAt + session.minutes * MINUTE_MS : 0;
  const running = session !== null && now < endsAt;

  return (
    <section aria-labelledby="seat-title" className="grid gap-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="seat-title" className="text-lg font-medium">
          Your seat: {zone.name}
        </h2>
        {seated && (
          <button type="button" className="link -my-3 min-h-11 text-sm" onClick={onLeave}>
            Leave it
          </button>
        )}
      </div>
      {session ? (
        <>
          <p className="font-mono text-5xl leading-none tracking-tight tabular-nums" role="timer">
            {running ? countdown(endsAt - now) : "Done"}
          </p>
          <Report
            history={history}
            zone={zone}
            from={session.startedAt}
            to={running ? now : endsAt}
          />
          <button type="button" className="btn" onClick={end}>
            {running ? "Stop the timer" : `Clear these ${minutesText(session.minutes)}`}
          </button>
        </>
      ) : (
        <>
          <p className="text-sm text-muted">
            Set a timer for this seat. When it ends, you see how much of the time was quiet. The
            timer stays on this device.
          </p>
          <div className="flex gap-2">
            <div className="segments">
              {LENGTHS.map((length) => (
                <label key={length}>
                  <input
                    type="radio"
                    name="session-length"
                    className="sr-only"
                    checked={minutes === length}
                    onChange={() => setMinutes(length)}
                  />
                  {length} min
                </label>
              ))}
            </div>
            <button
              type="button"
              className="btn flex-1"
              onClick={() => begin(zone.id, minutes)}
            >
              Start the timer
            </button>
          </div>
        </>
      )}
    </section>
  );
}
