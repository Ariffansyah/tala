"use client";

import { useState } from "react";
import { countdown, MINUTE_MS, minutesText } from "@/lib/clock";
import { sessionReport, type History } from "@/lib/history";
import type { Zone } from "@/lib/plan";
import type { Reading } from "@/lib/readings";
import type { Entry } from "@/lib/studyLog";
import { TONE } from "@/lib/tone";
import { useNow } from "@/lib/useNow";
import type { Session, useSession } from "@/lib/useSession";
import { Segments } from "./Segments";
import { StateMark } from "./StateMark";
import { stillness } from "./ZonePanel";

const LENGTHS = [25, 50].map((length) => [length, `${length} min`] as const);

const endOf = (session: Session) => session.startedAt + session.minutes * MINUTE_MS;

export const timeLeft = (session: Session, now: number) =>
  now < endOf(session)
    ? countdown(Math.min(endOf(session) - now, session.minutes * MINUTE_MS))
    : "Done";

type ReportProps = {
  history: History | null;
  zone: Zone;
  from: number;
  to: number;
  filling: boolean;
};

function Report({ history, zone, from, to, filling }: ReportProps) {
  const { Quiet, Murmur, Loud, measured } = sessionReport(history?.recent ?? [], zone.id, from, to);
  if (measured === 0)
    return (
      <p className="text-sm text-muted">
        {filling
          ? "The noise report fills in as the minutes pass."
          : `No readings from ${zone.name} in this time, so there is no noise report.`}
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

export type SeatProps = {
  zone: Zone;
  reading: Reading | undefined;
  timer: ReturnType<typeof useSession>;
  history: History | null;
  onKeep: (entry: Entry) => void;
};

export function TimerControls({ zone, reading, timer, history, onKeep }: SeatProps) {
  const [minutes, setMinutes] = useState(25);
  const now = useNow(1000);
  const { session, begin, end } = timer;

  if (!session)
    return (
      <div className="flex gap-2">
        <Segments
          name="session-length"
          value={minutes}
          options={LENGTHS}
          onChange={setMinutes}
        />
        <button type="button" className="btn flex-1" onClick={() => begin(zone.id, minutes)}>
          Start the timer
        </button>
      </div>
    );

  const endsAt = endOf(session);
  const running = now < endsAt;
  const keep = () => {
    const { Quiet: quiet, measured } = sessionReport(
      history?.recent ?? [],
      zone.id,
      session.startedAt,
      endsAt
    );
    onKeep({ zone: zone.name, endedAt: endsAt, minutes: session.minutes, quiet, measured });
    end();
  };

  return (
    <>
      <Report
        history={history}
        zone={zone}
        from={session.startedAt}
        to={running ? now : endsAt}
        filling={running && reading !== undefined}
      />
      {running ? (
        <button type="button" className="btn" onClick={end}>
          Stop the timer
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-primary" onClick={keep}>
            Add to my log
          </button>
          <button type="button" className="btn" onClick={end}>
            Clear these {minutesText(session.minutes)}
          </button>
        </div>
      )}
    </>
  );
}

type Props = SeatProps & { seated: boolean; onLeave: () => void; onStudy: () => void };

export function Seat({ seated, onLeave, onStudy, ...props }: Props) {
  const { zone, reading, timer, history } = props;
  const now = useNow(1000);
  return (
    <section aria-labelledby="seat-title">
      <div className={`grid gap-4 rounded-lg p-4 ${TONE[reading?.state ?? "Quiet"]}`}>
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="seat-title" className="title text-2xl">
            Your seat: {zone.name}
          </h2>
          {seated && (
            <button type="button" className="link -my-3 min-h-11 text-sm" onClick={onLeave}>
              Leave it
            </button>
          )}
        </div>
        {reading && (
          <p className="-mt-2 flex items-center gap-2">
            <StateMark state={reading.state} plain />
            {stillness(reading, history, now)}, around {Math.round(reading.dbLevel)} dB.
          </p>
        )}
        {timer.session ? (
          <p className="title text-5xl leading-none tabular-nums" role="timer">
            {timeLeft(timer.session, now)}
          </p>
        ) : (
          <p className="text-sm text-muted">
            Set a timer for this seat. When it ends, you see how much of the time was quiet. The
            timer stays on this device.
          </p>
        )}
        <TimerControls {...props} />
        <button type="button" className="btn btn-primary" onClick={onStudy}>
          Open the study view
        </button>
      </div>
    </section>
  );
}
