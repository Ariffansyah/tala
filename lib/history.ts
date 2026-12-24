import { stateOf } from "./classifier.ts";
import { MINUTE_MS } from "./clock.ts";
import { findZone, type Plan, type Zone, type ZoneUse } from "./plan.ts";
import type { Reading, ZoneReadings } from "./readings.ts";

export type Cell = {
  zoneId: string;
  day: number;
  hour: number;
  avgDb: number;
  speechEnergy: number;
  minutes: number;
  talk: number;
  loud: number;
};

export type QuietHour = Pick<Cell, "hour" | "avgDb" | "speechEnergy" | "minutes">;

export type Minute = { zoneId: string; at: number; avgDb: number; speechEnergy: number };

export type History = { week: Cell[]; recent: Minute[] };

export type Advice = { zone: Zone; share: number; hour: number; use: ZoneUse };

export const RECENT_MINUTES = 60;
export const EARLIER_MS = 30 * MINUTE_MS;
export const MIN_HOURS = 3;
export const ENOUGH_MINUTES = 10;

const SIMILAR_DB = 2;
const MAX_GAP_MINUTES = 3;
const ADVICE_MINUTES = 120;
const OFTEN = 0.25;
const RARELY = 0.05;

export function calmMinutes(recent: readonly Minute[], zoneId: string, now: number) {
  const minutes = recent.filter((minute) => minute.zoneId === zoneId).toSorted((a, b) => b.at - a.at);
  let edge = now;
  let since = now;
  for (const minute of minutes) {
    const gap = (edge - minute.at) / MINUTE_MS;
    if (gap > MAX_GAP_MINUTES || stateOf(minute.speechEnergy) !== "Quiet") break;
    edge = minute.at;
    since = minute.at;
  }
  return Math.round((now - since) / MINUTE_MS);
}

export function earlierReadings(
  plan: Plan,
  readings: ZoneReadings,
  recent: readonly Minute[],
  now: number
): ZoneReadings {
  const earlier: Record<string, Reading> = {};
  for (const { zoneId, at, avgDb, speechEnergy } of recent) {
    if (readings[zoneId] || now - at > EARLIER_MS || !findZone(plan, zoneId)) continue;
    if (earlier[zoneId] && earlier[zoneId].timestamp >= at) continue;
    earlier[zoneId] = {
      zoneId,
      dbLevel: avgDb,
      speechEnergy,
      state: stateOf(speechEnergy),
      timestamp: at,
    };
  }
  return earlier;
}

type Total = { minutes: number; db: number; speech: number };

function addUp<K>(cells: readonly Cell[], keyOf: (cell: Cell) => K) {
  const totals = new Map<K, Total>();
  for (const cell of cells) {
    const key = keyOf(cell);
    const total = totals.get(key) ?? { minutes: 0, db: 0, speech: 0 };
    total.minutes += cell.minutes;
    total.db += cell.avgDb * cell.minutes;
    total.speech += cell.speechEnergy * cell.minutes;
    totals.set(key, total);
  }
  return [...totals].map(([key, { minutes, db, speech }]) => ({
    key,
    minutes,
    avgDb: db / minutes,
    speechEnergy: speech / minutes,
  }));
}

export const byHour = (cells: readonly Cell[]): QuietHour[] =>
  addUp(cells, (cell) => cell.hour)
    .map(({ key, ...total }) => ({ hour: key, ...total }))
    .toSorted((a, b) => a.hour - b.hour);

export function quietestStretch(hours: readonly QuietHour[]) {
  const known = hours.filter((hour) => hour.minutes >= ENOUGH_MINUTES);
  if (known.length < MIN_HOURS) return null;
  const levels = new Map(known.map((hour) => [hour.hour, hour.avgDb]));
  const quietest = known.reduce((best, hour) => (hour.avgDb < best.avgDb ? hour : best));
  const similar = (hour: number) => (levels.get(hour) ?? Infinity) <= quietest.avgDb + SIMILAR_DB;
  let from = quietest.hour;
  let to = quietest.hour + 1;
  while (from > 0 && similar(from - 1)) from -= 1;
  while (to < 24 && similar(to)) to += 1;
  return { from, to };
}

export function usualSpot(plan: Plan, week: readonly Cell[], hour: number) {
  const usual = addUp(
    week.filter((cell) => cell.hour === hour && findZone(plan, cell.zoneId)?.use !== "group"),
    (cell) => cell.zoneId
  ).filter((entry) => entry.minutes >= ENOUGH_MINUTES && findZone(plan, entry.key));
  if (usual.length < 2) return null;
  const { key, avgDb } = usual.reduce((best, entry) => (entry.avgDb < best.avgDb ? entry : best));
  return { zone: findZone(plan, key)!, avgDb };
}

export function advice(plan: Plan, week: readonly Cell[]): Advice[] {
  return plan.zones.flatMap((zone) => {
    const cells = week.filter((cell) => cell.zoneId === zone.id);
    const total = cells.reduce((sum, cell) => sum + cell.minutes, 0);
    if (total < ADVICE_MINUTES) return [];
    const field = zone.use === "quiet" ? "loud" : "talk";
    const share = cells.reduce((sum, cell) => sum + cell[field], 0) / total;
    const byTime = new Map<number, number>();
    for (const cell of cells) byTime.set(cell.hour, (byTime.get(cell.hour) ?? 0) + cell[field]);
    const hour = [...byTime].reduce((most, entry) => (entry[1] > most[1] ? entry : most))[0];
    if (zone.use === "group") return share <= RARELY ? [{ zone, share, hour, use: "quiet" }] : [];
    if (share < OFTEN) return [];
    return [{ zone, share, hour, use: zone.use === "silent" ? "quiet" : "group" }];
  });
}

export function sessionReport(
  recent: readonly Minute[],
  zoneId: string,
  from: number,
  to: number
) {
  const counts = { Quiet: 0, Murmur: 0, Loud: 0 };
  for (const minute of recent)
    if (minute.zoneId === zoneId && minute.at > from && minute.at <= to + MINUTE_MS)
      counts[stateOf(minute.speechEnergy)] += 1;
  return { ...counts, measured: counts.Quiet + counts.Murmur + counts.Loud };
}

const quoted = (value: string | number) => {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) && typeof value === "string" ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const dayName = (day: number) => DAYS[day - 1] ?? "";

export function weekCsv(plan: Plan, week: readonly Cell[]) {
  const rows = week
    .toSorted((a, b) => a.zoneId.localeCompare(b.zoneId) || a.day - b.day || a.hour - b.hour)
    .map((cell) => [
      findZone(plan, cell.zoneId)?.name ?? cell.zoneId,
      dayName(cell.day),
      cell.hour,
      cell.avgDb,
      cell.speechEnergy,
      cell.minutes,
      cell.talk,
      cell.loud,
    ]);
  const head = [
    "zone",
    "weekday",
    "hour",
    "average_db",
    "speech_energy",
    "minutes_measured",
    "minutes_with_voices",
    "minutes_loud",
  ];
  return [head, ...rows].map((row) => row.map(quoted).join(",")).join("\r\n");
}
