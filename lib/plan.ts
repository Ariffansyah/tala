import { MAX_ITEMS, overlaps, parseItem, stretch, type Item } from "./interior.ts";

export type ZoneUse = "silent" | "quiet" | "group";

export type Seating =
  | "desks"
  | "tables"
  | "computers"
  | "booths"
  | "pods"
  | "lounge"
  | "shelves"
  | "open";

export type Rect = { x: number; y: number; w: number; h: number };

export type Zone = Rect & { id: string; name: string; use: ZoneUse; seating: Seating };

export type SilentHours = { from: number; to: number; timeZone: string };

export type Rounds = { startedAt: number; focus: number; rest: number; count: number };

export type Size = { w: number; h: number };

export type Plan = {
  zones: Zone[];
  size?: Size;
  items?: Item[];
  notice?: string;
  silentHours?: SilentHours;
  rounds?: Rounds;
};

export const ROOM_WIDTH = 24;
export const ROOM_HEIGHT = 16;
const DEFAULT_SIZE: Size = { w: ROOM_WIDTH, h: ROOM_HEIGHT };
export const LENGTH_LIMITS = [10, 36] as const;
export const DEPTH_LIMITS = [8, 24] as const;
const MIN_ZONE = 3;
export const MAX_ZONES = 12;
export const MAX_ZONE_NAME = 24;
export const MAX_NOTICE = 90;

export const USE_LABEL: Record<ZoneUse, string> = {
  silent: "Silent",
  quiet: "Low voices",
  group: "Group work",
};

export const RULE: Record<ZoneUse, string> = {
  silent: "No talking here",
  quiet: "Low voices are fine here",
  group: "Talking is fine here",
};

export const SEATING_LABEL: Record<Seating, string> = {
  tables: "Shared tables",
  desks: "Long desks",
  computers: "Computers",
  booths: "Booths",
  pods: "Closed pods",
  lounge: "Sofas",
  shelves: "Bookshelves",
  open: "Open floor",
};

export const DEFAULT_ITEMS: readonly Item[] = [
  { kind: "window", facing: 0, x: 1, y: 0, w: 4, h: 0 },
  { kind: "window", facing: 0, x: 5.5, y: 0, w: 4, h: 0 },
  { kind: "window", facing: 0, x: 10, y: 0, w: 4, h: 0 },
  { kind: "window", facing: 0, x: 17.5, y: 0, w: 5, h: 0 },
  { kind: "door", facing: 2, x: 12.5, y: ROOM_HEIGHT, w: 2, h: 0 },
];

export const TEMPLATES: Record<string, { name: string; plan: Plan }> = {
  library: {
    name: "Library floor",
    plan: {
      zones: [
        { id: "window-row", name: "Window Row", use: "quiet", seating: "desks", x: 0, y: 0, w: 15, h: 4 },
        { id: "quiet-pod", name: "Quiet Pod", use: "silent", seating: "pods", x: 16, y: 0, w: 8, h: 6 },
        { id: "stacks", name: "The Stacks", use: "silent", seating: "shelves", x: 0, y: 5, w: 5, h: 6 },
        { id: "center-table", name: "Center Table", use: "quiet", seating: "tables", x: 6, y: 5, w: 9, h: 6 },
        { id: "lounge", name: "Lounge", use: "group", seating: "lounge", x: 0, y: 12, w: 11, h: 4 },
        { id: "corner-booth", name: "Corner Booth", use: "group", seating: "booths", x: 16, y: 7, w: 8, h: 9 },
      ],
    },
  },
  lab: {
    name: "Coding lab",
    plan: {
      zones: [
        { id: "front-row", name: "Front Row", use: "quiet", seating: "computers", x: 0, y: 0, w: 15, h: 5 },
        { id: "middle-row", name: "Middle Row", use: "quiet", seating: "computers", x: 0, y: 5, w: 15, h: 5 },
        { id: "back-row", name: "Back Row", use: "silent", seating: "computers", x: 0, y: 11, w: 11, h: 5 },
        { id: "project-table", name: "Project Table", use: "group", seating: "tables", x: 16, y: 0, w: 8, h: 9 },
        { id: "help-desk", name: "Help Desk", use: "group", seating: "desks", x: 16, y: 10, w: 8, h: 6 },
      ],
    },
  },
  study: {
    name: "Study room",
    plan: {
      zones: [
        { id: "long-table", name: "Long Table", use: "quiet", seating: "tables", x: 0, y: 0, w: 14, h: 8 },
        { id: "wall-desks", name: "Wall Desks", use: "silent", seating: "desks", x: 0, y: 10, w: 11, h: 6 },
        { id: "sofas", name: "Sofas", use: "group", seating: "lounge", x: 16, y: 0, w: 8, h: 8 },
        { id: "call-booth", name: "Call Booth", use: "group", seating: "pods", x: 16, y: 10, w: 8, h: 6 },
      ],
    },
  },
};

export type Change = "move" | "size";

export const DEFAULT_PLAN = TEMPLATES.library.plan;

export const sizeOf = (plan: Pick<Plan, "size">) => plan.size ?? DEFAULT_SIZE;

export const itemsOf = (plan: Pick<Plan, "items">) => plan.items ?? DEFAULT_ITEMS;

export const findZone = (plan: Plan, id: string | null) =>
  plan.zones.find((zone) => zone.id === id);

const insideRoom = (rect: Rect, size: Size) =>
  rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= size.w && rect.y + rect.h <= size.h;

export const canPlace = (rect: Rect, others: readonly Rect[], size: Size = DEFAULT_SIZE) =>
  rect.w >= MIN_ZONE &&
  rect.h >= MIN_ZONE &&
  insideRoom(rect, size) &&
  !others.some((other) => overlaps(rect, other));

export const turn = <T extends Rect>(rect: T, roomWidth: number): T => ({
  ...rect,
  x: rect.y,
  y: roomWidth - rect.x - rect.w,
  w: rect.h,
  h: rect.w,
});

export const labelBelow = (zone: Rect) => zone.y === 0;

export function shiftZone<T extends Rect>(
  zone: T,
  others: readonly Rect[],
  across: number,
  down: number,
  change: Change,
  upright: boolean,
  size: Size = DEFAULT_SIZE
): T | null {
  const step = (a: number, d: number) =>
    stretch(zone, [a, d], change, upright, size, [MIN_ZONE, MIN_ZONE]);
  return (
    [step(across, down), step(across, 0), step(0, down)].find((next) =>
      canPlace(next, others, size)
    ) ?? null
  );
}

const NEW_SIZES = [
  [7, 5],
  [6, 4],
  [4, 4],
  [MIN_ZONE, MIN_ZONE],
] as const;

export function findSpace(zones: readonly Rect[], size: Size = DEFAULT_SIZE): Rect | null {
  for (const [w, h] of NEW_SIZES)
    for (let y = 0; y + h <= size.h; y += 1)
      for (let x = 0; x + w <= size.w; x += 1)
        if (canPlace({ x, y, w, h }, zones, size)) return { x, y, w, h };
  return null;
}

/** Never used before, or the new zone would inherit the readings and printed codes of a removed one. */
export const newZoneId = () => `zone-${Math.random().toString(36).slice(2, 10)}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isUse = (value: unknown): value is ZoneUse =>
  typeof value === "string" && Object.hasOwn(USE_LABEL, value);

const isSeating = (value: unknown): value is Seating =>
  typeof value === "string" && Object.hasOwn(SEATING_LABEL, value);

// Postgres refuses to store half an emoji and some control characters.
const cleanText = (value: unknown) =>
  typeof value === "string" ? value.replace(/[\s\p{Cc}\p{Cs}]+/gu, " ").trim() : "";

function parseZone(value: unknown): Zone | null {
  if (!isRecord(value)) return null;
  const { id, use, seating, x, y, w, h } = value;
  const name = cleanText(value.name);
  if (typeof id !== "string" || id.length > 24 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) return null;
  // Zones are looked up by id in plain objects, where "constructor" is always found.
  if (id in {}) return null;
  if (name.length === 0 || name.length > MAX_ZONE_NAME) return null;
  if (!isUse(use) || !isSeating(seating)) return null;
  if (![x, y, w, h].every(Number.isInteger)) return null;
  return { id, name, use, seating, x: Number(x), y: Number(y), w: Number(w), h: Number(h) };
}

const isWhole = (value: unknown, low: number, high: number): value is number =>
  Number.isInteger(value) && Number(value) >= low && Number(value) <= high;

export function isTimeZone(value: unknown): value is string {
  try {
    return (
      typeof value === "string" &&
      /^[A-Za-z]/.test(value) &&
      Boolean(new Intl.DateTimeFormat("en", { timeZone: value }))
    );
  } catch {
    return false;
  }
}

function parseSilentHours(value: unknown): SilentHours | null {
  if (!isRecord(value)) return null;
  const { from, to, timeZone } = value;
  if (!isWhole(from, 0, 23) || !isWhole(to, 0, 23) || from === to || !isTimeZone(timeZone))
    return null;
  return { from, to, timeZone };
}

export function parseRounds(value: unknown): Rounds | null {
  if (!isRecord(value)) return null;
  const { startedAt, focus, rest, count } = value;
  if (!isWhole(startedAt, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isWhole(focus, 5, 120) || !isWhole(rest, 1, 60) || !isWhole(count, 1, 12)) return null;
  return { startedAt, focus, rest, count };
}

function parseNotice(value: unknown) {
  const notice = cleanText(value);
  return notice.length > 0 && notice.length <= MAX_NOTICE ? notice : null;
}

function parseSize(value: unknown): Size | null {
  if (!isRecord(value)) return null;
  const { w, h } = value;
  if (!isWhole(w, ...LENGTH_LIMITS) || !isWhole(h, ...DEPTH_LIMITS) || h > w) return null;
  return { w, h };
}

export function parsePlan(value: unknown): Plan | null {
  if (!isRecord(value) || !Array.isArray(value.zones)) return null;
  if (value.zones.length === 0 || value.zones.length > MAX_ZONES) return null;
  const size = value.size === undefined ? DEFAULT_SIZE : parseSize(value.size);
  if (!size) return null;
  const zones: Zone[] = [];
  for (const candidate of value.zones) {
    const zone = parseZone(candidate);
    if (!zone || !canPlace(zone, zones, size) || findZone({ zones }, zone.id)) return null;
    zones.push(zone);
  }

  const plan: Plan = { zones };
  if (value.size !== undefined) plan.size = size;
  if (value.items !== undefined) {
    if (!Array.isArray(value.items) || value.items.length > MAX_ITEMS) return null;
    const items = value.items.map((item) => parseItem(item, size));
    if (!items.every((item) => item !== null)) return null;
    plan.items = items;
  }
  if (value.notice !== undefined) {
    const notice = parseNotice(value.notice);
    if (!notice) return null;
    plan.notice = notice;
  }
  if (value.silentHours !== undefined) {
    const silentHours = parseSilentHours(value.silentHours);
    if (!silentHours) return null;
    plan.silentHours = silentHours;
  }
  if (value.rounds !== undefined) {
    const rounds = parseRounds(value.rounds);
    if (!rounds) return null;
    plan.rounds = rounds;
  }
  return plan;
}
