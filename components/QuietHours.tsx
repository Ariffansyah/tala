"use client";

import { useState, type CSSProperties } from "react";
import { stateOf } from "@/lib/classifier";
import { hourLabel } from "@/lib/clock";
import {
  byHour,
  dayName,
  ENOUGH_MINUTES,
  MIN_HOURS,
  quietestStretch,
  type Cell,
  type History,
  type QuietHour,
} from "@/lib/history";
import type { Plan } from "@/lib/plan";
import { FILL } from "@/lib/tone";
import { Choice } from "./Choice";

const SCALE_DB = 80;
const DAYS = [1, 2, 3, 4, 5, 6, 7];
const TONE = { Quiet: "--quiet", Murmur: "--murmur", Loud: "--loud" } as const;

const shade = (speech: number) =>
  ({
    background: `color-mix(in oklab, var(${TONE[stateOf(speech)]}) ${Math.round(14 + speech * 34)}%, var(--paper))`,
  }) as CSSProperties;

function Hours({ hours, hour }: { hours: QuietHour[]; hour: number | null }) {
  const stretch = quietestStretch(hours);
  const scale = Math.max(SCALE_DB, ...hours.map((entry) => entry.avgDb));
  return (
    <table className="mt-6 w-full text-sm">
      <thead className="sr-only">
        <tr>
          <th scope="col">Hour</th>
          <th scope="col">Average loudness</th>
          <th scope="col">One-minute averages</th>
        </tr>
      </thead>
      <tbody>
        {hours.map((entry) => {
          const isQuietest =
            stretch !== null && entry.hour >= stretch.from && entry.hour < stretch.to;
          return (
            <tr
              key={entry.hour}
              className="group hover:bg-surface"
              title={`From ${entry.minutes} one-minute averages`}
            >
              <th scope="row" className="w-28 py-1.5 text-left font-normal tabular-nums">
                <span
                  className={isQuietest ? "rounded-sm bg-accent px-1 font-medium text-on-accent" : "px-1"}
                >
                  {hourLabel(entry.hour)}
                </span>
                {entry.hour === hour && <span className="ml-2 font-medium">now</span>}
              </th>
              <td className="py-1.5">
                <div className="flex items-center gap-3 pr-16">
                  <div
                    className={`h-1 ${FILL[stateOf(entry.speechEnergy)]}`}
                    style={{ width: `${(entry.avgDb / scale) * 100}%` }}
                  />
                  <span className="-mr-16 w-14 shrink-0 tabular-nums">
                    {Math.round(entry.avgDb)} dB
                  </span>
                </div>
              </td>
              <td className="sr-only">{entry.minutes}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Days({ cells, day, hour }: { cells: Cell[]; day: number | null; hour: number | null }) {
  const days = new Map(DAYS.map((one) => [one, byHour(cells.filter((cell) => cell.day === one))]));
  return (
    <table className="mt-6 w-full table-fixed border-separate border-spacing-0.5 text-sm">
      <thead>
        <tr>
          <th scope="col" className="w-14">
            <span className="sr-only">Hour</span>
          </th>
          {DAYS.map((one) => (
            <th
              key={one}
              scope="col"
              className={`pb-1 text-center ${one === day ? "font-medium text-ink" : "font-normal text-muted"}`}
            >
              <span aria-hidden="true">{dayName(one).slice(0, 3)}</span>
              <span className="sr-only">{dayName(one)}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {byHour(cells).map((row) => (
          <tr key={row.hour}>
            <th scope="row" className="text-left font-normal tabular-nums">
              {hourLabel(row.hour)}
            </th>
            {DAYS.map((one) => {
              const entry = days.get(one)?.find((cell) => cell.hour === row.hour);
              const isNow = one === day && row.hour === hour;
              return (
                <td
                  key={one}
                  className={`h-8 rounded-sm text-center font-mono tabular-nums ${
                    isNow ? "outline-2 -outline-offset-2 outline-ink" : ""
                  }`}
                  style={entry ? shade(entry.speechEnergy) : undefined}
                  title={entry && `${stateOf(entry.speechEnergy)}, ${Math.round(entry.avgDb)} dB on average`}
                >
                  {entry ? (
                    Math.round(entry.avgDb)
                  ) : (
                    <span className="sr-only">Not measured</span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type Props = {
  plan: Plan;
  history: History | null;
  failed: boolean;
  onRetry: () => void;
  now: number;
  liveDb: number | null;
};

export function QuietHours({ plan, history, failed, onRetry, now, liveDb }: Props) {
  const [zoneId, setZoneId] = useState("");
  const [daily, setDaily] = useState(false);
  const week = history?.week ?? [];
  const measured = plan.zones.filter((zone) => week.some((cell) => cell.zoneId === zone.id));
  const zone = measured.find((one) => one.id === zoneId);
  const cells = zone ? week.filter((cell) => cell.zoneId === zone.id) : week;
  const hours = byHour(cells);
  const stretch = quietestStretch(hours);
  const date = now > 0 ? new Date(now) : null;
  const hour = date && date.getHours();
  const day = date && (date.getDay() || 7);
  const usual = hours.find((entry) => entry.hour === hour);

  return (
    <section aria-labelledby="hours-title">
      <h2 id="hours-title" className="text-2xl title sm:text-3xl">
        {stretch
          ? `${zone ? `${zone.name}: quietest` : "Quietest"} from ${hourLabel(stretch.from)} to ${hourLabel(stretch.to)}`
          : "Quiet hours"}
      </h2>

      {failed && (
        <div className="mt-3 flex flex-wrap items-center gap-4" role="alert">
          <p>The history could not be loaded.</p>
          <button type="button" className="btn" onClick={onRetry}>
            Load it again
          </button>
        </div>
      )}
      {!history && !failed && <p className="mt-3 min-h-40 text-muted">Loading the history.</p>}
      {history && hours.length === 0 && (
        <p className="mt-3 max-w-prose text-muted">
          There is no history yet. The first average is saved after a microphone has listened for a
          minute.
        </p>
      )}

      {hours.length > 0 && (
        <>
          <p className="mt-3 max-w-prose text-muted">
            {stretch
              ? ""
              : `Tala names the quietest stretch once ${MIN_HOURS} different hours have ${ENOUGH_MINUTES} measured minutes each. `}
            {stretch && usual && !zone && liveDb !== null
              ? `Around ${hourLabel(usual.hour)} this room is usually near ${Math.round(usual.avgDb)} dB. Right now it is ${Math.round(liveDb)}. `
              : ""}
            Averages from the last 28 days, in your local time.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="segments">
              {[false, true].map((option) => (
                <label key={String(option)}>
                  <input
                    type="radio"
                    name="history-view"
                    className="sr-only"
                    checked={daily === option}
                    onChange={() => setDaily(option)}
                  />
                  {option ? "Day by day" : "All days"}
                </label>
              ))}
            </div>
            {measured.length > 1 && (
              <Choice
                label="Zone"
                hideLabel
                value={zone?.id ?? ""}
                onChange={setZoneId}
                options={[["", "Whole room"], ...measured.map((one) => [one.id, one.name] as const)]}
              />
            )}
          </div>
          {daily ? (
            <Days cells={cells} day={day} hour={hour} />
          ) : (
            <Hours hours={hours} hour={hour} />
          )}
        </>
      )}
    </section>
  );
}
