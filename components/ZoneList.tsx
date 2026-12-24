import { minutesText } from "@/lib/clock";
import { trendOf, type History } from "@/lib/history";
import { RULE, type Zone } from "@/lib/plan";
import type { ZoneReadings } from "@/lib/readings";
import { MOOD } from "@/lib/tone";
import { minutesSince } from "./FloorPlan";
import { StateMark } from "./StateMark";

type Props = {
  zones: readonly Zone[];
  readings: ZoneReadings;
  earlier: ZoneReadings;
  history: History | null;
  now: number;
  selected: string | null;
  best?: string;
  notesFor: (zoneId: string) => string[];
  onSelect: (zoneId: string) => void;
};

export function ZoneList(props: Props) {
  const { zones, readings, earlier, history, now, selected, best, notesFor, onSelect } = props;
  return (
    <ol className="border-b border-line">
      {zones.map((zone) => {
        const live = readings[zone.id];
        const reading = live ?? earlier[zone.id];
        const trend = live && history && trendOf(history.recent, zone.id, now);
        const status = !reading
          ? "Nobody is listening here"
          : live
            ? `${reading.state} now${trend ? `, getting ${trend}` : ""}`
            : `${reading.state} ${minutesText(minutesSince(reading.timestamp, now))} ago`;
        const notes = [...(zone.id === best ? ["Best spot"] : []), ...notesFor(zone.id)];
        return (
          <li key={zone.id} className="border-t border-line">
            <button
              type="button"
              aria-pressed={zone.id === selected}
              onClick={() => onSelect(zone.id)}
              className="zone-row flex min-h-16 w-full items-center gap-4 px-2 py-2.5 text-left sm:px-3"
            >
              <span className="grid w-5 shrink-0 place-items-center">
                {reading && (
                  <StateMark state={reading.state} className={`size-5 ${live ? "" : "opacity-60"}`} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg leading-tight font-medium">
                  {zone.name}
                  {notes.length > 0 && (
                    <span className="rounded-sm bg-accent px-1.5 py-0.5 text-xs text-on-accent">
                      {notes.join(", ")}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-sm text-muted">
                  {status}. {RULE[zone.use]}.
                </span>
              </span>
              {reading && (
                <span
                  className={`rounded-md px-2.5 py-1.5 title text-2xl leading-none tabular-nums ${live ? MOOD[reading.state] : "text-muted"}`}
                >
                  {Math.round(reading.dbLevel)}
                  <span className="ml-1 text-sm text-muted">dB</span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
