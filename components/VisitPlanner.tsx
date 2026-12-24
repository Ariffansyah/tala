"use client";

import { useState } from "react";
import { hourLabel } from "@/lib/clock";
import { bestVisits, dayName, ENOUGH_MINUTES, type History } from "@/lib/history";
import type { Plan } from "@/lib/plan";
import { Choice } from "./Choice";
import { Segments } from "./Segments";
import { StateMark } from "./StateMark";

const LENGTHS = [
  [1, "1 hour"],
  [2, "2 hours"],
  [3, "3 hours"],
] as const;

type Props = { plan: Plan; history: History; now: number };

export function VisitPlanner({ plan, history, now }: Props) {
  const date = new Date(now);
  const today = date.getDay() || 7;
  const [ahead, setAhead] = useState("0");
  const [hours, setHours] = useState<1 | 2 | 3>(2);
  const dayAhead = (days: number) => ((today - 1 + days) % 7) + 1;
  const day = dayAhead(Number(ahead));
  const earliest = ahead === "0" ? date.getHours() + 1 : 0;

  const thatDay = history.week.filter((cell) => cell.day === day);
  const fromDay = bestVisits(plan, thatDay, hours, earliest);
  const visits = fromDay.length > 0 ? fromDay : bestVisits(plan, history.week, hours, earliest);
  const [first, ...others] = visits;

  return (
    <section aria-labelledby="visit-title">
      <h2 id="visit-title" className="text-2xl title sm:text-3xl">
        Plan a visit
      </h2>
      <p className="mt-3 max-w-prose text-muted">
        Pick a day and how long you want to stay. Tala looks for the quietest stretch in each zone.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Choice
          label="Day"
          hideLabel
          value={ahead}
          onChange={setAhead}
          options={Array.from({ length: 7 }, (_, days) => [
            String(days),
            days === 0 ? "Later today" : days === 1 ? "Tomorrow" : dayName(dayAhead(days)),
          ])}
        />
        <fieldset>
          <legend className="sr-only">Length of the visit</legend>
          <Segments name="visit-length" value={hours} options={LENGTHS} onChange={setHours} />
        </fieldset>
      </div>
      <div className="mt-6" aria-live="polite">
        {first ? (
          <>
            <div className="rounded-lg bg-surface p-4 sm:p-6">
              <p className="text-2xl leading-tight title sm:text-4xl">
                {first.zone.name}, {hourLabel(first.from)} to {hourLabel(first.to)}
              </p>
              <p className="mt-2 flex items-center gap-2">
                <StateMark state={first.state} />
                Usually {first.state.toLowerCase()}, near {Math.round(first.avgDb)} dB
              </p>
            </div>
            {others.length > 0 && (
              <ul className="mt-4 border-b border-line text-sm">
                {others.map(({ zone, from, to, avgDb, state }) => (
                  <li
                    key={zone.id}
                    className="flex min-h-11 items-center gap-x-4 border-t border-line py-2"
                  >
                    <StateMark state={state} />
                    <span className="min-w-0 flex-1">
                      {zone.name}, {hourLabel(from)} to {hourLabel(to)}
                    </span>
                    <span className="tabular-nums">{Math.round(avgDb)} dB</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 max-w-prose text-sm text-muted">
              {fromDay.length > 0
                ? `From readings taken on ${dayName(day)}s in the last 28 days.`
                : `There are too few readings from ${dayName(day)}s, so this uses every day of the last 28.`}
            </p>
          </>
        ) : (
          <p className="max-w-prose text-muted">
            {ahead === "0"
              ? "No measured stretch that long is left today. Try a shorter visit or another day."
              : `No zone has ${hours === 1 ? "an hour" : `${hours} hours in a row`} with ${ENOUGH_MINUTES} measured minutes each. Try a shorter visit.`}
          </p>
        )}
      </div>
    </section>
  );
}
