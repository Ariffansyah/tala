"use client";

import type { CSSProperties } from "react";
import { MINUTE_MS, minutesText } from "@/lib/clock";
import { SPACE_TEXT, type Spaces } from "@/lib/people";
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

const noSignal: SignalOf = () => undefined;

type Props = {
  plan: Plan;
  readings: ZoneReadings;
  earlier?: ZoneReadings;
  now?: number;
  seats?: Record<string, number>;
  spaces?: Spaces;
  signalOf?: SignalOf;
  selected: string | null;
  notesFor?: (zoneId: string) => string[];
  captionFor?: (zoneId: string) => string;
  onSelect: (zoneId: string) => void;
  best?: string;
  children?: React.ReactNode;
};

export function FloorPlan(props: Props) {
  const { plan, readings, earlier = {}, now = 0, seats = {}, spaces = {} } = props;
  const { signalOf = noSignal, selected, best, notesFor, captionFor, onSelect, children } = props;
  const size = sizeOf(plan);
  const heardAt = (id: string) => {
    const live = signalOf(id)?.latest ?? readings[id];
    const past = earlier[id];
    return live ?? (past && { ...past, past: true });
  };
  return (
    <div className="plan-card">
      <div className="plan-frame" style={planShape(size)}>
        <PlanSheet plan={plan} layer="floor" />
        <SoundMap plan={plan} heardAt={heardAt} signalOf={signalOf} />
        <PlanSheet plan={plan} layer="drawing" seats={seats} />
        {children}
        <ul>
          {plan.zones.map((zone) => {
            const live = readings[zone.id];
            const past = live ? undefined : earlier[zone.id];
            const reading = live ?? past;
            const age = past && minutesSince(past.timestamp, now);
            const people = seats[zone.id] ?? 0;
            const left = spaces[zone.id]?.left;
            const isBest = zone.id === best;
            const lines = [
              isBest && "Best seat",
              ...(notesFor?.(zone.id) ?? []),
              left && SPACE_TEXT[left],
              captionFor?.(zone.id),
              age && `${age} min ago`,
            ].filter(Boolean);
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
                  className={`zone-box zone-button flex-col items-start p-1.5 max-[23rem]:p-0.5 sm:p-2 short:p-1 ${labelSide(zone, size)}`}
                >
                  <span
                    className={`tag max-w-full px-1.5 py-1 text-left text-xs leading-tight max-[23rem]:px-1 max-[23rem]:text-[0.6875rem] sm:px-2 sm:text-sm short:px-1.5 short:text-xs ${
                      isBest ? "tag-best" : ""
                    }`}
                  >
                    <span className="block break-words">
                      {zone.name}
                      {reading && (
                        <span aria-hidden="true">
                          {" "}
                          <span className="whitespace-nowrap">
                            <StateMark
                              state={reading.state}
                              plain={isBest}
                              className="mr-1 ml-px inline size-3 align-[-0.09em]"
                            />
                            <span className="font-medium tabular-nums">
                              {Math.round(reading.dbLevel)}
                            </span>
                          </span>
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
                    {lines.map((line) => (
                      <span key={String(line)} className="block font-medium">
                        <span className="sr-only">, </span>
                        {line}
                      </span>
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
