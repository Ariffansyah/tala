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
import { Fold } from "./Fold";
import { StateMark } from "./StateMark";
import { VisitPlanner } from "./VisitPlanner";

const SCALE_DB = 70;
const DAYS = [1, 2, 3, 4, 5, 6, 7];
const TONE = { Quiet: "--quiet", Murmur: "--murmur", Loud: "--loud" } as const;

const shade = (speech: number) =>
  ({
    background: `color-mix(in oklab, var(${TONE[stateOf(speech)]}) ${Math.round(12 + speech * 30)}%, var(--paper))`,
  }) as CSSProperties;

type HoursProps = {
  hours: QuietHour[];
  hour: number | null;
  stretch: { from: number; to: number } | null;
};

function Hours({ hours, hour, stretch }: HoursProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const scale = Math.max(SCALE_DB, ...hours.map((entry) => entry.avgDb));
  const shown =
    hours.find((entry) => entry.hour === (picked ?? hour)) ??
    hours.find((entry) => entry.hour === stretch?.from) ??
    hours[0];
  const state = stateOf(shown.speechEnergy);
  const every = hours.length > 8 ? 3 : 1;
  return (
    <figure className="mt-6">
      <div className="flex h-36 items-end border-b border-edge">
        {hours.map((entry) => {
          const isQuietest =
            stretch !== null && entry.hour >= stretch.from && entry.hour < stretch.to;
          return (
            <button
              key={entry.hour}
              type="button"
              aria-pressed={entry.hour === shown.hour}
              aria-label={`${hourLabel(entry.hour)}: ${stateOf(entry.speechEnergy)}, ${Math.round(entry.avgDb)} decibels on average${isQuietest ? ", in the quietest stretch" : ""}`}
              onClick={() => setPicked(entry.hour)}
              onFocus={() => setPicked(entry.hour)}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setPicked(entry.hour);
              }}
              className={`flex h-full min-w-0 flex-1 items-end justify-center ${isQuietest ? "bg-calm" : ""}`}
            >
              <span
                className={`w-full max-w-6 rounded-t-[4px] ${FILL[stateOf(entry.speechEnergy)]} ${
                  entry.hour === shown.hour ? "" : "opacity-65"
                }`}
                style={{
                  height: `${(entry.avgDb / scale) * 100}%`,
                  marginInline: "1px",
                }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-1.5 flex text-xs text-muted tabular-nums" aria-hidden="true">
        {hours.map((entry, index) => (
          <span key={entry.hour} className="min-w-0 flex-1 text-center whitespace-nowrap">
            {index % every === 0 ? String(entry.hour).padStart(2, "0") : ""}
          </span>
        ))}
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
        <StateMark state={state} />
        <span className="font-bold">
          {shown.hour === hour ? "Now" : `At ${hourLabel(shown.hour)}`}: usually{" "}
          {state.toLowerCase()}, near {Math.round(shown.avgDb)} dB
        </span>
        <span className="text-sm text-muted">from {shown.minutes} measured minutes</span>
      </figcaption>
    </figure>
  );
}

function Days({ cells, day, hour }: { cells: Cell[]; day: number | null; hour: number | null }) {
  const days = new Map(DAYS.map((one) => [one, byHour(cells.filter((cell) => cell.day === one))]));
  return (
    <table className="w-full table-fixed border-separate border-spacing-0.5 text-sm">
      <thead>
        <tr>
          <th scope="col" className="w-13">
            <span className="sr-only">Hour</span>
          </th>
          {DAYS.map((one) => (
            <th
              key={one}
              scope="col"
              className={`pb-1 text-center ${one === day ? "font-bold text-ink" : "font-normal text-muted"}`}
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
                  className={`h-8 rounded-[6px] text-center tabular-nums ${
                    isNow ? "font-bold outline-2 -outline-offset-2 outline-ink" : ""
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
  visitPlan?: Plan;
  history: History | null;
  failed: boolean;
  onRetry: () => void;
  now: number;
  liveDb: number | null;
};

/** `visitPlan` adds a visit planner under the chart. It holds the rules without today's changes. */
export function QuietHours(props: Props) {
  const { plan, visitPlan, history, failed, onRetry, now, liveDb } = props;
  const [zoneId, setZoneId] = useState("");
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
    <>
      <section aria-labelledby="hours-title">
        <h2 id="hours-title" className="title text-2xl leading-tight">
          {stretch
            ? `Quietest from ${hourLabel(stretch.from)} to ${hourLabel(stretch.to)}`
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
            There is no history yet. The first average is saved after a microphone has listened for
            a minute.
          </p>
        )}

        {hours.length > 0 && (
          <>
            <p className="mt-3 max-w-prose text-muted">
              {stretch
                ? ""
                : `Tala names the quietest stretch once ${MIN_HOURS} different hours have ${ENOUGH_MINUTES} measured minutes each. `}
              {stretch && usual && !zone && liveDb !== null
                ? `This room is usually near ${Math.round(usual.avgDb)} dB at this hour. Right now it is ${Math.round(liveDb)}. `
                : ""}
              Averages from the last 28 days.
            </p>
            {measured.length > 1 && (
              <div className="mt-4 max-w-72">
                <Choice
                  label="Part of the room"
                  value={zone?.id ?? ""}
                  onChange={setZoneId}
                  options={[
                    ["", "Whole room"],
                    ...measured.map((one) => [one.id, one.name] as const),
                  ]}
                />
              </div>
            )}
            <Hours hours={hours} hour={hour} stretch={stretch} />
            {!visitPlan && (
              <div className="folds mt-6">
                <Fold title="Day by day" note="Average decibels for every hour of the week.">
                  <Days cells={cells} day={day} hour={hour} />
                </Fold>
              </div>
            )}
          </>
        )}
      </section>
      {visitPlan && history && hours.length > 0 && now > 0 && (
        <>
          <VisitPlanner plan={visitPlan} history={history} now={now} />
          <div className="folds">
            <Fold title="Day by day" note="Average decibels for every hour of the week.">
              <Days cells={cells} day={day} hour={hour} />
            </Fold>
          </div>
        </>
      )}
    </>
  );
}
