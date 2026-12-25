import { MINUTE_MS } from "./clock.ts";
import { parseRounds, type Rounds } from "./plan.ts";
import { roundAt } from "./rules.ts";

/** `from` is when this person began, which is later than `startedAt` after joining others. */
export type Session = Rounds & { zoneId: string; from: number; logged: number };

export type Stretch = { from: number; to: number };

export const PACES = [
  { focus: 25, rest: 5, count: 4 },
  { focus: 50, rest: 10, count: 2 },
] as const;

export function parseSession(value: string | null): Session | null {
  try {
    const stored = JSON.parse(value ?? "null") as Record<string, unknown> | null;
    if (!stored || typeof stored.zoneId !== "string") return null;
    const { zoneId, startedAt, minutes } = stored;
    // A timer that was already running when breaks were added has only its length.
    const old = { startedAt, focus: minutes, rest: 5, count: 1 };
    const rounds = parseRounds(stored) ?? parseRounds(old);
    if (!rounds) return null;
    const from = Number.isFinite(stored.from) ? Number(stored.from) : rounds.startedAt;
    const logged = Number.isInteger(stored.logged) ? Number(stored.logged) : 0;
    return { ...rounds, zoneId, from, logged };
  } catch {
    return null;
  }
}

export function phaseAt(session: Rounds, now: number) {
  const phase = roundAt(session, now);
  return phase && phase.kind !== "silent" ? phase : null;
}

const focusStart = ({ startedAt, focus, rest }: Rounds, round: number) =>
  startedAt + round * (focus + rest) * MINUTE_MS;

/** The study time of each round up to `now`, without the breaks and without time before joining. */
export const stretches = (session: Session, now: number): Stretch[] =>
  Array.from({ length: session.count }, (_, round) => {
    const start = focusStart(session, round);
    return {
      from: Math.max(start, session.from),
      to: Math.min(start + session.focus * MINUTE_MS, now),
    };
  });

/** How many rounds are over, and the study time of those that are not in the log yet. */
export function finished(session: Session, now: number) {
  const over = Array.from(
    { length: session.count },
    (_, round) => focusStart(session, round) + session.focus * MINUTE_MS
  ).filter((end) => end <= now).length;
  return { over, rounds: stretches(session, now).slice(session.logged, over) };
}

export const minutesIn = ({ from, to }: Stretch) => Math.round((to - from) / MINUTE_MS);
