"use client";

import { useState } from "react";
import { clockTime, lengthText } from "@/lib/clock";
import { dayName } from "@/lib/history";
import { SAMPLE_CODE } from "@/lib/readings";
import { GOALS, studyWeek, type Day } from "@/lib/studyLog";
import type { StudyLog } from "@/lib/useStudy";
import { Choice } from "./Choice";
import { Lead } from "./Lead";

const LOWEST_TOP = 60;
const LAST = 5;

const weekday = (at: number) => dayName(new Date(at).getDay() || 7);
const percent = (share: number) => `${Math.round(share * 100)}%`;

const describe = (day: Day, isToday: boolean) => {
  const name = isToday ? "Today" : weekday(day.at);
  return day.minutes === 0
    ? `${name}: ${isToday ? "nothing yet" : "no study time"}`
    : `${name}: ${lengthText(day.minutes)}, ${day.quiet} min of it quiet`;
};

type Props = { log: StudyLog; now: number; code: string };

export function StudyWeek({ log, now, code }: Props) {
  const { entries, goal, setGoal, erase } = log;
  const [picked, setPicked] = useState(6);
  const [sure, setSure] = useState(false);
  if (now === 0) return null;
  const { days, minutes, today, quietShare, best } = studyWeek(entries, now);
  const top = Math.max(LOWEST_TOP, goal ?? 0, ...days.map((day) => day.minutes));
  const height = (value: number) => `${(value / top) * 100}%`;
  const left = goal ? goal - today : 0;

  return (
    <section aria-labelledby="week-title" className="grid gap-4">
      <Lead id="week-title" title="Your study week." className="text-xl">
        {minutes === 0
            ? "Start the timer at your seat. Each finished round lands here."
            : `${lengthText(minutes)} in seven days${quietShare === null ? "" : `, ${percent(quietShare)} of it quiet`}.${
                best ? ` You focus best at ${best.zone}, quiet ${percent(best.share)} of the time.` : ""
              }`}
      </Lead>

      {entries.length > 0 && (
        <figure>
          <div className="relative flex h-32 items-end border-b border-edge">
            {goal && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-muted"
                style={{ bottom: height(goal) }}
              >
                <span className="absolute right-0 bottom-0.5 bg-paper pl-1 text-xs text-muted">
                  Goal {lengthText(goal)}
                </span>
              </span>
            )}
            {days.map((day, index) => {
              const isToday = index === days.length - 1;
              const rest = day.minutes - day.quiet;
              return (
                <button
                  key={day.at}
                  type="button"
                  aria-label={describe(day, isToday)}
                  aria-pressed={index === picked}
                  onClick={() => setPicked(index)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") setPicked(index);
                  }}
                  onFocus={() => setPicked(index)}
                  className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-0.5 rounded-t-sm aria-pressed:bg-surface"
                >
                  {rest > 0 && (
                    <span
                      className="w-5 rounded-t-[4px] bg-edge"
                      style={{ height: height(rest) }}
                    />
                  )}
                  {day.quiet > 0 && (
                    <span
                      className={`w-5 bg-quiet ${rest > 0 ? "" : "rounded-t-[4px]"}`}
                      style={{ height: height(day.quiet) }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 flex text-center text-xs text-muted" aria-hidden="true">
            {days.map((day, index) => (
              <span
                key={day.at}
                className={`flex-1 ${index === picked ? "font-bold text-ink" : ""}`}
              >
                {index === days.length - 1 ? "Today" : weekday(day.at).slice(0, 3)}
              </span>
            ))}
          </div>
          <figcaption className="mt-3 grid gap-2 text-sm">
            <span className="font-bold">{describe(days[picked], picked === days.length - 1)}</span>
            <span className="flex flex-wrap gap-x-5 gap-y-1 text-muted">
              <span className="flex items-center gap-2">
                <span className="size-3 rounded-[4px] bg-quiet" aria-hidden="true" /> Quiet
              </span>
              <span className="flex items-center gap-2">
                <span className="size-3 rounded-[4px] bg-edge" aria-hidden="true" /> Not quiet, or
                not measured
              </span>
            </span>
          </figcaption>
        </figure>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-end gap-4">
        <Choice
          label="Daily goal"
          value={String(goal ?? "")}
          onChange={(value) => setGoal(value ? Number(value) : null)}
          options={[
            ["", "No goal"],
            ...GOALS.map((minutes) => [String(minutes), lengthText(minutes)] as const),
          ]}
        />
        {goal && (
          <p className="pb-3 text-sm text-muted" role="status">
            {left > 0 ? `${lengthText(left)} to go today` : "Today’s goal is reached"}
          </p>
        )}
      </div>

      {entries.length > 0 && (
        <details className="text-sm">
          <summary className="link flex min-h-11 list-none items-center">Your last rounds</summary>
          <ul>
            {entries.slice(0, LAST).map((entry) => (
              <li
                key={`${entry.room} ${entry.zone} ${entry.endedAt}`}
                className="flex justify-between gap-4 border-t border-line py-2.5"
              >
                <span className="min-w-0">
                  {entry.zone}
                  {entry.room !== code && entry.room !== SAMPLE_CODE && ` in ${entry.room}`}
                  <span className="block text-muted">
                    {weekday(entry.endedAt)} {clockTime(entry.endedAt)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  {lengthText(entry.minutes)}
                  <span className="block text-muted">
                    {entry.measured > 0
                      ? `${percent(entry.quiet / entry.measured)} quiet`
                      : "not measured"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-muted">
        <p>
          {code === SAMPLE_CODE
            ? "Made-up days, to show how your own week will look."
            : "It stays on this device."}
        </p>
        {erase && entries.length > 0 && !sure && (
          <button type="button" className="link min-h-11 text-ink" onClick={() => setSure(true)}>
            Erase it
          </button>
        )}
        {erase && sure && (
          <span className="flex flex-wrap items-center gap-2 text-ink">
            Erase every day?
            <button
              type="button"
              className="btn"
              onClick={() => {
                erase();
                setSure(false);
              }}
            >
              Erase
            </button>
            <button type="button" className="btn" onClick={() => setSure(false)}>
              Keep it
            </button>
          </span>
        )}
      </div>
    </section>
  );
}
