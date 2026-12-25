"use client";

import { useState } from "react";
import { hourLabel } from "@/lib/clock";
import { dayName, ENOUGH_MINUTES, visitsOn, type History } from "@/lib/history";
import type { Plan } from "@/lib/plan";
import { MOOD } from "@/lib/tone";
import { Choice } from "./Choice";
import { Segments } from "./Segments";
import { StateMark } from "./StateMark";

const LENGTHS = [
  [1, "1 h"],
  [2, "2 h"],
  [3, "3 h"],
] as const;

type Props = { plan: Plan; history: History; now: number };

export function VisitPlanner({ plan, history, now }: Props) {
  const today = new Date(now).getDay() || 7;
  const [ahead, setAhead] = useState("1");
  const [hours, setHours] = useState<1 | 2 | 3>(2);
  const dayAhead = (days: number) => ((today - 1 + days) % 7) + 1;
  const { day, visits, fromThatDay } = visitsOn(plan, history.week, Number(ahead), hours, now);
  const [first, ...others] = visits;

  return (
    <section aria-labelledby="visit-title" className="grid gap-5">
      <h2 id="visit-title" className="title text-2xl leading-tight">
        When should you come?
      </h2>
      <div className="grid max-w-lg grid-cols-2 gap-3">
        <Choice
          label="Day"
          value={ahead}
          onChange={setAhead}
          options={Array.from({ length: 7 }, (_, days) => [
            String(days),
            days === 0 ? "Later today" : days === 1 ? "Tomorrow" : dayName(dayAhead(days)),
          ])}
        />
        <Segments
          name="visit-length"
          legend="For how long"
          value={hours}
          options={LENGTHS}
          onChange={setHours}
        />
      </div>
      <div aria-live="polite">
        {first ? (
          <>
            <div className={`rounded-lg p-5 ${MOOD[first.state]}`}>
              <p className="title text-3xl leading-none sm:text-4xl">
                {hourLabel(first.from)} to {hourLabel(first.to)}
              </p>
              <p className="mt-2.5 flex items-center gap-2">
                <StateMark state={first.state} />
                {first.zone.name}, usually {first.state.toLowerCase()}, near{" "}
                {Math.round(first.avgDb)} dB
              </p>
            </div>
            {others.length > 0 && (
              <ul className="mt-2">
                {others.map(({ zone, from, to, avgDb, state }) => (
                  <li
                    key={zone.id}
                    className="flex min-h-12 items-center gap-x-3 border-b border-line py-2"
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
              {fromThatDay
                ? `From readings taken on ${dayName(day)}s in the last 28 days.`
                : `There are too few readings from ${dayName(day)}s, so this uses every day of the last 28.`}
            </p>
          </>
        ) : (
          <p className="max-w-prose text-muted">
            {ahead === "0"
              ? "No measured stretch that long is left today. Try a shorter visit or another day."
              : `No spot has ${hours === 1 ? "an hour" : `${hours} hours in a row`} with ${ENOUGH_MINUTES} measured minutes each. Try a shorter visit.`}
          </p>
        )}
      </div>
    </section>
  );
}
