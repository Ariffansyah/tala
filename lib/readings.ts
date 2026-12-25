import { clamp, type RoomState, type Snapshot } from "./classifier.ts";
import type { Spaces } from "./people.ts";
import { findZone, type Plan, type Zone, type ZoneUse } from "./plan.ts";

export type Reading = {
  zoneId: string;
  dbLevel: number;
  speechEnergy: number;
  state: RoomState;
  timestamp: number;
};

export type ZoneReadings = Record<string, Reading | undefined>;

export type ZoneAverage = { zoneId: string; avgDb: number; speechEnergy: number };

export type Intent = "focus" | "talk";

export type RoomSummary = {
  code: string;
  zones: number;
  measured: number;
  spot: { name: string; dbLevel: number; state: RoomState } | null;
};

export const EMIT_MS = 2000;
export const STALE_MS = 7000;
export const NUDGE_COOLDOWN_S = 20;
export const NUDGE_SHOWN_MS = 9000;

export const RANK: Record<RoomState, number> = { Quiet: 0, Murmur: 1, Loud: 2 };

const HOLD_DB = 4;
const EARLIER_PENALTY = 100;
export const WARM_AFTER_MS = 20_000;
const WARM_RAMP_MS = 30_000;
const COOL_SPEED = 4;

const inRange = (value: unknown, low: number, high: number): value is number =>
  typeof value === "number" && value >= low && value <= high;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isState = (value: unknown): value is RoomState =>
  typeof value === "string" && Object.hasOwn(RANK, value);

/** Without a plan, the caller still has to check that the zone exists. */
export function parseReading(value: unknown, plan?: Plan): Reading | null {
  if (!isRecord(value)) return null;
  const { zoneId, dbLevel, speechEnergy, state, timestamp } = value;
  if (typeof zoneId !== "string" || (plan && !findZone(plan, zoneId))) return null;
  if (!inRange(dbLevel, 0, 130) || !inRange(speechEnergy, 0, 1) || !isState(state)) return null;
  if (!inRange(timestamp, 0, Number.MAX_SAFE_INTEGER)) return null;
  return { zoneId, dbLevel, speechEnergy, state, timestamp };
}

export function parseZoneAverage(value: unknown): ZoneAverage | null {
  if (!isRecord(value)) return null;
  const { zoneId, avgDb, speechEnergy } = value;
  if (typeof zoneId !== "string" || !inRange(avgDb, 0, 130) || !inRange(speechEnergy, 0, 1))
    return null;
  return { zoneId, avgDb, speechEnergy };
}

export function parseNudge(value: unknown, plan: Plan): { zoneId?: string } | null {
  if (!isRecord(value)) return null;
  if (value.zoneId === undefined) return {};
  const { zoneId } = value;
  return typeof zoneId === "string" && findZone(plan, zoneId) ? { zoneId } : null;
}

export const readingFrom = (zoneId: string, snapshot: Snapshot): Reading => ({
  zoneId,
  dbLevel: Math.round(snapshot.dbLevel * 10) / 10,
  speechEnergy: Math.round(snapshot.speechEnergy * 1000) / 1000,
  state: snapshot.state,
  timestamp: Date.now(),
});

export const normalizeRoomCode = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "-");

export const isRoomCode = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length >= 3 &&
  value.length <= 24 &&
  /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);

// Not a valid room code, so it can never clash with a real room.
export const SAMPLE_CODE = "Sample";

export const roomPath = (code: string) => (code === SAMPLE_CODE ? "/sample" : `/room/${code}`);

export const roomTopic = (code: string) => `tala:${code}`;

export const liveCount = (plan: Plan, readings: ZoneReadings) =>
  plan.zones.filter((zone) => readings[zone.id]).length;

const UNSUITED = 1000;
const UNMEASURED = 2000;
// More than a full, loud zone can score, so a full zone follows every other one that suits.
const FULL = 700;

export function rankZones(
  plan: Plan,
  readings: ZoneReadings,
  intent: Intent,
  held?: string,
  earlier: ZoneReadings = {},
  spaces: Spaces = {}
): Zone[] {
  const score = (zone: Zone) => {
    const live = readings[zone.id];
    const reading = live ?? earlier[zone.id];
    const suited = (zone.use === "group") === (intent === "talk") ? 0 : UNSUITED;
    if (!reading) return suited + UNMEASURED;
    return (
      suited +
      RANK[reading.state] * 200 +
      reading.dbLevel +
      (live ? 0 : EARLIER_PENALTY) +
      (spaces[zone.id]?.left === "full" ? FULL : 0) -
      (zone.id === held ? HOLD_DB : 0)
    );
  };
  return plan.zones.toSorted((a, b) => score(a) - score(b));
}

export function bestSpot(
  plan: Plan,
  readings: ZoneReadings,
  intent: Intent,
  held?: string,
  earlier: ZoneReadings = {},
  spaces: Spaces = {}
): Zone | undefined {
  const [first] = rankZones(plan, readings, intent, held, earlier, spaces).filter(
    (zone) => readings[zone.id] ?? earlier[zone.id]
  );
  if (intent === "talk" && first?.use !== "group")
    return plan.zones
      .filter((zone) => zone.use === "group")
      .find((zone, index, group) => spaces[zone.id]?.left !== "full" || index === group.length - 1);
  return first;
}

export const loudestLevel = (readings: ZoneReadings) =>
  Math.max(0, ...Object.values(readings).map((reading) => reading?.speechEnergy ?? 0));

export function excess(use: ZoneUse, state: RoomState) {
  if (use === "group" || state === "Quiet") return 0;
  if (state === "Loud") return 1;
  return use === "silent" ? 0.5 : 0;
}

type Chatter = { level: number; ms: number; at: number };

export class Patience {
  private readonly heard = new Map<string, Chatter>();

  warmth(zone: Zone, state: RoomState | undefined, now: number) {
    const before = this.heard.get(zone.id);
    if (!before && !state) return 0;
    const noise = state ? excess(zone.use, state) : 0;
    const elapsed = before ? now - before.at : 0;
    const ms = clamp(
      (before?.ms ?? 0) + (noise > 0 ? elapsed : -elapsed * COOL_SPEED),
      0,
      WARM_AFTER_MS + WARM_RAMP_MS
    );
    const level = noise > 0 ? noise : (before?.level ?? 0);
    this.heard.set(zone.id, { level, ms, at: now });
    return level * clamp((ms - WARM_AFTER_MS) / WARM_RAMP_MS, 0, 1);
  }
}
