import { MINUTE_MS } from "./clock.ts";
import { findZone, parseRounds, type Plan, type Rounds } from "./plan.ts";
import { roundAt } from "./rules.ts";

/** What a page tells the room while someone sits. It never holds a name. */
export type Presence = { zoneId: string; space?: Space; timer?: Rounds };

export type SpaceLeft = "plenty" | "few" | "full";

export type Space = { left: SpaceLeft; at: number };

export type Spaces = Record<string, Space | undefined>;

export type Person = Presence & { id: string };

export const SPACE_LABEL: Record<SpaceLeft, string> = {
  plenty: "Plenty",
  few: "A few",
  full: "Full",
};

export const SPACE_TEXT: Record<SpaceLeft, string> = {
  plenty: "Plenty of seats",
  few: "A few seats",
  full: "Full",
};

export const SPACE_KEEPS_MS = 60 * MINUTE_MS;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

function parseSpace(value: unknown): Space | undefined {
  if (!isRecord(value)) return undefined;
  const { left, at } = value;
  if (typeof left !== "string" || !Object.hasOwn(SPACE_LABEL, left)) return undefined;
  return Number.isSafeInteger(at) ? { left: left as SpaceLeft, at: Number(at) } : undefined;
}

export function parsePeople(presence: unknown, plan: Plan): Person[] {
  if (!isRecord(presence)) return [];
  return Object.entries(presence).flatMap(([id, entries]) => {
    const [person] = (Array.isArray(entries) ? entries : []).flatMap((entry): Person[] => {
      if (!isRecord(entry) || typeof entry.zoneId !== "string") return [];
      if (!findZone(plan, entry.zoneId)) return [];
      const space = parseSpace(entry.space);
      const timer = parseRounds(entry.timer) ?? undefined;
      return [{ id, zoneId: entry.zoneId, ...(space && { space }), ...(timer && { timer }) }];
    });
    return person ? [person] : [];
  });
}

export function countSeats(people: readonly Person[]) {
  const seats: Record<string, number> = {};
  for (const { zoneId } of people) seats[zoneId] = (seats[zoneId] ?? 0) + 1;
  return seats;
}

const TOO_NEW_MS = 2 * MINUTE_MS;

/** The latest word on each zone. An old one is dropped, since tables fill up and empty. */
export function spacesNow(people: readonly Person[], now: number): Spaces {
  const spaces: Spaces = {};
  for (const { zoneId, space } of people) {
    if (!space || now - space.at > SPACE_KEEPS_MS || space.at > now + TOO_NEW_MS) continue;
    if (space.at > (spaces[zoneId]?.at ?? 0)) spaces[zoneId] = space;
  }
  return spaces;
}

export const sameRounds = (a: Rounds, b: Rounds) =>
  a.startedAt === b.startedAt && a.focus === b.focus && a.rest === b.rest && a.count === b.count;

export type Group = { timer: Rounds; people: number };

/** The timer most others at this zone share. `self` is this page, which does not count. */
export function groupAt(
  people: readonly Person[],
  zoneId: string,
  self: string,
  now: number
): Group | null {
  const groups: Group[] = [];
  for (const { id, zoneId: at, timer } of people) {
    if (id === self || at !== zoneId || !timer || timer.startedAt > now + TOO_NEW_MS) continue;
    if (!roundAt(timer, now)) continue;
    const known = groups.find((group) => sameRounds(group.timer, timer));
    if (known) known.people += 1;
    else groups.push({ timer, people: 1 });
  }
  return (
    groups.toSorted(
      (a, b) => b.people - a.people || b.timer.startedAt - a.timer.startedAt
    )[0] ?? null
  );
}
