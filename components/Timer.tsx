"use client";

import { useState } from "react";
import { clockTime, countdown, MINUTE_MS, minutesText } from "@/lib/clock";
import { sessionReport, type History } from "@/lib/history";
import { sameRounds, type Group } from "@/lib/people";
import type { Zone } from "@/lib/plan";
import type { Reading } from "@/lib/readings";
import { minutesIn, PACES, phaseAt, stretches, type Session } from "@/lib/session";
import { useNow } from "@/lib/useNow";
import type { Study } from "@/lib/useStudy";
import { Segments } from "./Segments";

const OPTIONS = PACES.map(({ focus, rest }) => [focus, `${focus} + ${rest} break`] as const);

const people = (count: number) => (count === 1 ? "1 other person" : `${count} others`);

/** What the clock shows: the time left in this round or break, or that all rounds are over. */
export function clockOf(session: Session, now: number) {
  const phase = phaseAt(session, now);
  if (!phase) return { text: "Done", note: "All rounds are over." };
  const length = (phase.kind === "focus" ? session.focus : session.rest) * MINUTE_MS;
  const text = countdown(Math.min(phase.endsAt - now, length));
  if (phase.kind === "rest") return { text, note: `Break until ${phase.until}` };
  return {
    text,
    note:
      phase.count === 1
        ? `Until ${phase.until}`
        : `Round ${phase.round} of ${phase.count}, until ${phase.until}`,
  };
}

function Report({ session, history, zone }: { session: Session; history: History | null; zone: Zone }) {
  const now = useNow(10_000);
  const done = stretches(session, now).filter((round) => minutesIn(round) > 0);
  const counts = { quiet: 0, "low voices": 0, loud: 0 };
  for (const { from, to } of done) {
    const { Quiet, Murmur, Loud } = sessionReport(history?.recent ?? [], zone.id, from, to);
    counts.quiet += Quiet;
    counts["low voices"] += Murmur;
    counts.loud += Loud;
  }
  const parts = [
    { name: "quiet", minutes: counts.quiet, tone: "bg-quiet" },
    { name: "low voices", minutes: counts["low voices"], tone: "bg-murmur" },
    { name: "loud", minutes: counts.loud, tone: "bg-loud" },
  ].filter((part) => part.minutes > 0);
  if (parts.length === 0) return null;
  return (
    <div>
      <div className="flex h-2 gap-0.5" aria-hidden="true">
        {parts.map(({ name, minutes, tone }) => (
          <span key={name} className={`rounded-sm ${tone}`} style={{ flex: minutes }} />
        ))}
      </div>
      <p className="mt-2 text-sm text-muted">
        In the last hour: {parts.map(({ name, minutes }) => `${minutes} min ${name}`).join(", ")}.
      </p>
    </div>
  );
}

function Together({ group, joined, onJoin }: { group: Group; joined: boolean; onJoin: () => void }) {
  const now = useNow(1000);
  const phase = phaseAt(group.timer, now);
  if (!phase) return null;
  const many = group.people > 1;
  const doing = phase.kind === "focus" ? (many ? "study" : "studies") : many ? "are on a break" : "is on a break";
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md bg-soft p-2 pl-3.5">
      <p className="min-w-0 flex-1 basis-40 py-1 leading-snug font-bold" role="status">
        {joined
          ? `${people(group.people)} ${many ? "share" : "shares"} this timer`
          : `${people(group.people)} here ${doing} until ${clockTime(phase.endsAt)}`}
      </p>
      {!joined && (
        <button type="button" className="btn btn-primary" onClick={onJoin}>
          Join {many ? "them" : "in"}
        </button>
      )}
    </div>
  );
}

export type SeatProps = {
  zone: Zone;
  reading: Reading | undefined;
  study: Study;
  group: Group | null;
  history: History | null;
};

export function TimerControls({ zone, study, group, history }: SeatProps) {
  const [focus, setFocus] = useState<number>(PACES[0].focus);
  const now = useNow(1000);
  const { session, begin, join, end } = study;
  const running = session && phaseAt(session, now);
  const joined = Boolean(running && group && sameRounds(session, group.timer));
  const pace = PACES.find((one) => one.focus === focus) ?? PACES[0];

  return (
    <div className="grid gap-3">
      {group && (!running || joined) && (
        <Together group={group} joined={joined} onJoin={() => join(zone.id, group.timer)} />
      )}
      {session && <Report session={session} history={history} zone={zone} />}
      {running ? (
        <button type="button" className="btn" onClick={end}>
          Stop the timer
        </button>
      ) : session ? (
        <>
          <p className="text-sm text-muted">These rounds are in your study week.</p>
          <button type="button" className="btn btn-primary" onClick={end}>
            Set a new timer
          </button>
        </>
      ) : (
        <>
          <Segments
            name="pace"
            legend="Minutes per round"
            value={focus}
            options={OPTIONS}
            onChange={setFocus}
          />
          <button
            type="button"
            className={`btn btn-big ${group ? "" : "btn-primary"}`}
            onClick={() => begin(zone.id, pace)}
          >
            Start the timer
          </button>
          <p className="text-sm text-muted">
            {pace.count} rounds of {minutesText(pace.focus)}, stop whenever you like. People at{" "}
            {zone.name} can see that a timer runs and join it. They never see who you are.
          </p>
        </>
      )}
    </div>
  );
}
