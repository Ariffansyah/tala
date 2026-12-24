import { dayName } from "@/lib/history";
import { clockTime, minutesText } from "@/lib/clock";
import { weekOf, type Entry } from "@/lib/studyLog";
import { Fold } from "./Fold";

const SHOWN = 5;

const quietText = ({ quiet, measured }: Entry) =>
  measured > 0 ? `${Math.round((quiet / measured) * 100)}% quiet` : "not measured";

type Props = { entries: readonly Entry[]; now: number; onClear: () => void };

export function StudyLog({ entries, now, onClear }: Props) {
  const { sessions, minutes, quietShare } = weekOf(entries, now);
  const share = quietShare === null ? "" : `, ${Math.round(quietShare * 100)}% of it quiet`;
  return (
    <Fold
      title="Your study log"
      note={
        sessions === 0
          ? "Nothing in the last 7 days."
          : `${minutesText(minutes)} in the last 7 days${share}.`
      }
    >
      <ul className="border-b border-line text-sm">
        {entries.slice(0, SHOWN).map((entry) => (
          <li
            key={entry.endedAt}
            className="flex flex-wrap justify-between gap-x-4 border-t border-line py-2"
          >
            <span>
              {entry.zone}, {entry.minutes} min
              <span className="block text-muted">
                {dayName(new Date(entry.endedAt).getDay() || 7)} {clockTime(entry.endedAt)}
              </span>
            </span>
            <span className="tabular-nums">{quietText(entry)}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-4 text-sm">
        <p className="text-muted">Kept on this device only.</p>
        <button type="button" className="link min-h-11" onClick={onClear}>
          Erase it
        </button>
      </div>
    </Fold>
  );
}
