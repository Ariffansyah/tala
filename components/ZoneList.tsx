import { minutesText } from "@/lib/clock";
import { trendOf, type History } from "@/lib/history";
import { SPACE_TEXT, type Spaces } from "@/lib/people";
import { RULE, type Zone } from "@/lib/plan";
import type { ZoneReadings } from "@/lib/readings";
import { MOOD } from "@/lib/tone";
import { minutesSince } from "./FloorPlan";
import { StateMark } from "./StateMark";

type Props = {
  zones: readonly Zone[];
  readings: ZoneReadings;
  earlier: ZoneReadings;
  spaces: Spaces;
  history: History | null;
  now: number;
  selected: string | null;
  best?: string;
  notesFor: (zoneId: string) => string[];
  onSelect: (zoneId: string) => void;
};

export function ZoneList(props: Props) {
  const { zones, readings, earlier, spaces, history, now, selected, best, notesFor } = props;
  return (
    <ol className="grid gap-1">
      {zones.map((zone) => {
        const live = readings[zone.id];
        const reading = live ?? earlier[zone.id];
        const trend = live && history && trendOf(history.recent, zone.id, now);
        const status = !reading
          ? "Nobody is listening here"
          : live
            ? `${reading.state} now${trend ? `, getting ${trend}` : ""}`
            : `${reading.state} ${minutesText(minutesSince(reading.timestamp, now))} ago`;
        const notes = [...(zone.id === best ? ["Best seat"] : []), ...notesFor(zone.id)];
        const left = spaces[zone.id]?.left;
        return (
          <li key={zone.id}>
            <button
              type="button"
              aria-pressed={zone.id === selected}
              onClick={() => props.onSelect(zone.id)}
              className="zone-row flex min-h-18 w-full items-center gap-4 px-2 py-2.5 text-left"
            >
              <span
                className={`grid size-14 shrink-0 place-items-center rounded-md ${reading && live ? MOOD[reading.state] : "bg-surface text-muted"}`}
              >
                {reading ? (
                  <span className="grid justify-items-center gap-1">
                    <StateMark state={reading.state} />
                    <span className="title text-lg leading-none tabular-nums">
                      {Math.round(reading.dbLevel)}
                    </span>
                    <span className="sr-only">decibels</span>
                  </span>
                ) : (
                  <span aria-hidden="true" className="h-0.5 w-4 rounded-sm bg-edge" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg leading-tight font-bold">
                  {zone.name}
                  {notes.length > 0 && (
                    <span className="rounded-sm bg-primary px-1.5 py-0.5 text-xs text-on-primary">
                      {notes.join(", ")}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-sm text-muted">
                  {status}. {left ? `${SPACE_TEXT[left]}. ` : ""}
                  {RULE[zone.use]}.
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
