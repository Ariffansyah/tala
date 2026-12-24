import { clockTime, hourLabel, MINUTE_MS } from "./clock.ts";
import type { Plan, Rounds, SilentHours, ZoneUse } from "./plan.ts";

export type Period =
  | { kind: "silent"; until: string }
  | { kind: "focus" | "rest"; until: string; endsAt: number; round: number; count: number };

export function isSilentAt({ from, to, timeZone }: SilentHours, now: number) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(now)
  );
  return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}

export function roundAt({ startedAt, focus, rest, count }: Rounds, now: number): Period | null {
  const cycle = (focus + rest) * MINUTE_MS;
  const index = Math.floor(Math.max(0, now - startedAt) / cycle);
  const start = startedAt + index * cycle;
  const focusEnds = start + focus * MINUTE_MS;
  const focusing = now < focusEnds;
  if (index >= count || (index === count - 1 && !focusing)) return null;
  const endsAt = focusing ? focusEnds : start + cycle;
  return {
    kind: focusing ? "focus" : "rest",
    until: clockTime(endsAt),
    endsAt,
    round: index + 1,
    count,
  };
}

const withQuietAs = (plan: Plan, use: ZoneUse): Plan => ({
  ...plan,
  zones: plan.zones.map((zone) => (zone.use === "quiet" ? { ...zone, use } : zone)),
});

export function rulesNow(plan: Plan, now: number): { plan: Plan; period: Period | null } {
  if (now === 0) return { plan, period: null };
  if (plan.silentHours && isSilentAt(plan.silentHours, now))
    return {
      plan: { ...plan, zones: plan.zones.map((zone) => ({ ...zone, use: "silent" })) },
      period: { kind: "silent", until: hourLabel(plan.silentHours.to) },
    };
  const period = plan.rounds ? roundAt(plan.rounds, now) : null;
  if (!period) return { plan, period: null };
  return { plan: withQuietAs(plan, period.kind === "focus" ? "silent" : "group"), period };
}

export function periodText(period: Period) {
  if (period.kind === "silent")
    return `Silent hours until ${period.until}. No talking in any zone.`;
  if (period.kind === "rest")
    return `Break until ${period.until}. Talking is fine outside the silent zones.`;
  return `Focus round ${period.round} of ${period.count}. No talking until ${period.until}, except in group zones.`;
}
