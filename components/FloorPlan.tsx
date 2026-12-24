"use client";

import type { CSSProperties } from "react";
import { MINUTE_MS, minutesText } from "@/lib/clock";
import {
  labelBelow,
  sizeOf,
  turn,
  USE_LABEL,
  type Plan,
  type Rect,
  type Size,
} from "@/lib/plan";
import type { ZoneReadings } from "@/lib/readings";
import { heardLevel, type LevelOf } from "@/lib/terrain";
import { isStill } from "@/lib/theme";
import { PlanSheet, planShape, SHEET_MARGIN } from "./PlanSheet";
import { SoundMap, type SignalOf } from "./SoundMap";
import { StateMark } from "./StateMark";

const share = (value: number, total: number) => `${(value / total) * 100}%`;

export function zoneBox(zone: Rect, size: Size): CSSProperties {
  const long = size.w + SHEET_MARGIN * 2;
  const short = size.h + SHEET_MARGIN * 2;
  const tall = turn(zone, size.w);
  return {
    "--left": share(zone.x + SHEET_MARGIN, long),
    "--top": share(zone.y + SHEET_MARGIN, short),
    "--width": share(zone.w, long),
    "--height": share(zone.h, short),
    "--tall-left": share(tall.x + SHEET_MARGIN, short),
    "--tall-top": share(tall.y + SHEET_MARGIN, long),
    "--tall-width": share(tall.w, short),
    "--tall-height": share(tall.h, long),
  } as CSSProperties;
}

export const labelSide = (zone: Rect, size: Size) =>
  `${labelBelow(turn(zone, size.w)) ? "justify-end" : "justify-start"} ${labelBelow(zone) ? "sm:justify-end" : "sm:justify-start"}`;

export const minutesSince = (at: number, now: number) =>
  Math.max(1, Math.round((now - at) / MINUTE_MS));

type Props = {
  plan: Plan;
  readings: ZoneReadings;
  earlier?: ZoneReadings;
  now?: number;
  seats?: Record<string, number>;
  levelOf: LevelOf;
  signalOf: SignalOf;
  selected: string | null;
  notesFor?: (zoneId: string) => string[];
  captionFor?: (zoneId: string) => string;
  onSelect: (zoneId: string) => void;
  best?: string;
  children?: React.ReactNode;
};

export function FloorPlan(props: Props) {
  const { plan, readings, earlier = {}, now = 0, seats = {}, levelOf, signalOf } = props;
  const { selected, best, notesFor, captionFor, onSelect, children } = props;
  const size = sizeOf(plan);
  const earlierLevelOf: LevelOf = (id) => heardLevel(earlier[id]?.speechEnergy);
  return (
    <div className="plan-frame" style={planShape(size)}>
      <PlanSheet plan={plan} layer="floor" />
      <SoundMap
        plan={plan}
        levelOf={levelOf}
        earlierLevelOf={earlierLevelOf}
        signalOf={signalOf}
      />
      <PlanSheet plan={plan} layer="drawing" seats={seats} />
      {children}
      <ul>
        {plan.zones.map((zone) => {
          const live = readings[zone.id];
          const past = live ? undefined : earlier[zone.id];
          const reading = live ?? past;
          const age = past && minutesSince(past.timestamp, now);
          const people = seats[zone.id] ?? 0;
          const isBest = zone.id === best;
          const notes = [...(isBest ? ["Best spot"] : []), ...(notesFor?.(zone.id) ?? [])];
          const captions = [captionFor?.(zone.id), age && `${age} min ago`].filter(Boolean);
          return (
            <li key={zone.id}>
              <button
                type="button"
                aria-pressed={zone.id === selected}
                onClick={(event) => {
                  onSelect(zone.id);
                  event.currentTarget.scrollIntoView({
                    block: "nearest",
                    behavior: isStill() ? "auto" : "smooth",
                  });
                }}
                style={zoneBox(zone, size)}
                className={`zone-box zone-button flex-col items-start gap-1 p-1 sm:p-2 short:p-1 ${labelSide(zone, size)}`}
              >
                <span
                  className={`flex max-w-full items-center gap-x-1.5 rounded-sm px-1 py-0.5 text-left text-xs leading-tight font-medium sm:px-1.5 sm:text-sm short:px-1 short:text-xs ${
                    isBest ? "bg-accent text-on-accent" : live ? "bg-paper text-ink" : "bg-surface text-muted"
                  }`}
                >
                  {reading && <StateMark state={reading.state} plain={isBest} />}
                  <span className="min-w-0 break-words">
                    {zone.name}
                    {reading && (
                      <span aria-hidden="true" className="font-normal tabular-nums">
                        {" "}
                        {Math.round(reading.dbLevel)}
                      </span>
                    )}
                  </span>
                  <span className="sr-only">
                    {reading
                      ? `, ${reading.state}, ${Math.round(reading.dbLevel)} decibels${age ? `, measured ${minutesText(age)} ago` : ""}`
                      : ", no sensor"}
                    , {USE_LABEL[zone.use]}
                    {people > 0 && `, ${people} checked in`}
                  </span>
                </span>
                {notes.length + captions.length > 0 && (
                  <span
                    className={`max-w-full rounded-sm px-1 py-0.5 text-left text-xs leading-tight sm:px-1.5 ${
                      isBest
                        ? "bg-accent font-medium text-on-accent"
                        : notes.length > 0
                          ? "bg-ink font-medium text-paper"
                          : "bg-surface text-muted"
                    }`}
                  >
                    {[...notes, ...captions].join(", ")}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
