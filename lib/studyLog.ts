import { MINUTE_MS } from "./clock.ts";

export type Entry = {
  zone: string;
  endedAt: number;
  minutes: number;
  quiet: number;
  measured: number;
};

export type PlacedEntry = Entry & { room: string };

export type Day = { at: number; minutes: number; quiet: number };

export const MAX_ENTRIES = 300;
export const GOALS = [30, 60, 90, 120, 180, 240] as const;
const DAYS_SHOWN = 7;
const PLACE_DAYS = 28;
const ENOUGH_MEASURED = 20;

function isEntry(value: unknown): value is Entry {
  if (typeof value !== "object" || value === null) return false;
  const { zone, endedAt, minutes, quiet, measured } = value as Record<string, unknown>;
  return (
    typeof zone === "string" &&
    [endedAt, minutes, quiet, measured].every((number) => Number.isFinite(number))
  );
}

export function parseLog(value: string | null): Entry[] {
  try {
    const list: unknown = JSON.parse(value ?? "[]");
    return Array.isArray(list) ? list.filter(isEntry).slice(0, MAX_ENTRIES) : [];
  } catch {
    return [];
  }
}

export function parseGoal(value: string | null) {
  const goal = Number(value);
  return GOALS.find((one) => one === goal) ?? null;
}

const startOfDay = (now: number, daysAgo: number) => {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysAgo).getTime();
};

/** The last seven calendar days, today last, and the place with the largest quiet share. */
export function studyWeek(entries: readonly PlacedEntry[], now: number) {
  const starts = Array.from({ length: DAYS_SHOWN }, (_, index) =>
    startOfDay(now, DAYS_SHOWN - 1 - index)
  );
  const days: Day[] = starts.map((at, index) => {
    const end = starts[index + 1] ?? startOfDay(now, -1);
    const own = entries.filter(({ endedAt }) => endedAt >= at && endedAt < end);
    return {
      at,
      minutes: own.reduce((sum, entry) => sum + entry.minutes, 0),
      quiet: own.reduce((sum, entry) => sum + Math.min(entry.quiet, entry.minutes), 0),
    };
  });
  const week = entries.filter(({ endedAt }) => endedAt >= starts[0]);
  const measured = week.reduce((sum, entry) => sum + entry.measured, 0);
  const quiet = week.reduce((sum, entry) => sum + entry.quiet, 0);

  const places = new Map<string, { zone: string; room: string; quiet: number; measured: number }>();
  for (const { zone, room, endedAt, quiet: calm, measured: heard } of entries) {
    if (now - endedAt > PLACE_DAYS * 24 * 60 * MINUTE_MS) continue;
    const key = `${room} ${zone}`;
    const place = places.get(key) ?? { zone, room, quiet: 0, measured: 0 };
    place.quiet += calm;
    place.measured += heard;
    places.set(key, place);
  }
  const [best] = [...places.values()]
    .filter((place) => place.measured >= ENOUGH_MEASURED)
    .map((place) => ({ zone: place.zone, room: place.room, share: place.quiet / place.measured }))
    .toSorted((a, b) => b.share - a.share);

  return {
    days,
    minutes: days.reduce((sum, day) => sum + day.minutes, 0),
    today: days[DAYS_SHOWN - 1].minutes,
    quietShare: measured > 0 ? quiet / measured : null,
    best: best ?? null,
  };
}
