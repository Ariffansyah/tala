import { MINUTE_MS } from "./clock.ts";

export type Entry = {
  zone: string;
  endedAt: number;
  minutes: number;
  quiet: number;
  measured: number;
};

export const MAX_ENTRIES = 60;
const WEEK_MS = 7 * 24 * 60 * MINUTE_MS;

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

export function weekOf(entries: readonly Entry[], now: number) {
  const week = entries.filter((entry) => now - entry.endedAt < WEEK_MS);
  const total = (field: "minutes" | "quiet" | "measured") =>
    week.reduce((sum, entry) => sum + entry[field], 0);
  const measured = total("measured");
  return {
    sessions: week.length,
    minutes: total("minutes"),
    quietShare: measured > 0 ? total("quiet") / measured : null,
  };
}
