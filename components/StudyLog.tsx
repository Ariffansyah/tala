import { dayName } from "@/lib/history";
import { clockTime, minutesText } from "@/lib/clock";
import { weekOf, type Entry } from "@/lib/studyLog";

const SHOWN = 5;

const quietText = ({ quiet, measured }: Entry) =>
  measured > 0 ? `${Math.round((quiet / measured) * 100)}% quiet` : "not measured";

type Props = { entries: readonly Entry[]; now: number; onClear: () => void };

export function StudyLog({ entries, now, onClear }: Props) {
  const { sessions, minutes, quietShare } = weekOf(entries, now);
  return (
    <section aria-labelledby="log-title" className="grid gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="log-title" className="title text-2xl">
          Your study log
        </h2>
        <button type="button" className="link -my-3 min-h-11 text-sm" onClick={onClear}>
          Erase it
        </button>
      </div>
      <p className="text-sm text-muted">
        {sessions === 0
          ? "Nothing in the last 7 days."
          : `${minutesText(minutes)} in the last 7 days${quietShare === null ? "" : `, ${Math.round(quietShare * 100)}% of the measured time quiet`}.`}{" "}
        Kept on this device only.
      </p>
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
    </section>
  );
}
