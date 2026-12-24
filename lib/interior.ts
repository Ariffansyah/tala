import type { Change, Rect, Seating, Size } from "./plan.ts";

export type Facing = 0 | 1 | 2 | 3;

export type ItemKind =
  | Exclude<Seating, "open">
  | "counter"
  | "plant"
  | "stairs"
  | "wall"
  | "closed"
  | "door"
  | "window";

/** `facing` names the wall behind the item: top, right, bottom, left. Doors and windows lie on that wall. */
export type Item = Rect & { kind: ItemKind; facing: Facing };

type ItemInfo = { label: string; w: number; h: number; min: readonly [w: number, h: number] };

export const ITEMS: Record<ItemKind, ItemInfo> = {
  door: { label: "Door", w: 2, h: 0, min: [1, 0] },
  window: { label: "Window", w: 4, h: 0, min: [1, 0] },
  wall: { label: "Wall", w: 4, h: 0.5, min: [0.5, 0.5] },
  closed: { label: "Closed area", w: 5, h: 4, min: [1, 1] },
  stairs: { label: "Stairs", w: 4, h: 2, min: [1, 1] },
  tables: { label: "Table", w: 2.5, h: 2, min: [1.5, 2] },
  desks: { label: "Desk", w: 2.5, h: 2, min: [1, 2] },
  computers: { label: "Computer desk", w: 2.5, h: 2, min: [1, 2] },
  booths: { label: "Booth", w: 3, h: 2, min: [3, 2] },
  pods: { label: "Closed pod", w: 2, h: 3, min: [2, 2] },
  lounge: { label: "Sofas", w: 3.5, h: 2, min: [3.5, 2] },
  shelves: { label: "Bookshelf", w: 3, h: 0.5, min: [1, 0.5] },
  counter: { label: "Counter", w: 3, h: 1, min: [0.5, 0.5] },
  plant: { label: "Plant", w: 1, h: 1, min: [0.5, 0.5] },
};

export const STEP = 0.5;
export const MAX_ITEMS = 60;

const FACINGS: readonly Facing[] = [0, 1, 2, 3];
const INWARD = [
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
] as const;

export const isOpening = ({ kind }: Pick<Item, "kind">) => kind === "door" || kind === "window";

const isClosed = ({ kind }: Item) => kind === "closed";
const round = (value: number) => Math.round(value / STEP) * STEP;
const limit = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const turned = (facing: Facing) => facing % 2 === 1;

export const covers = (rect: Rect, x: number, y: number) =>
  x > rect.x && x < rect.x + rect.w && y > rect.y && y < rect.y + rect.h;

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function stretch<T extends Rect>(
  rect: T,
  [across, down]: readonly [across: number, down: number],
  change: Change,
  upright: boolean,
  size: Size,
  [minW, minH]: readonly [w: number, h: number]
): T {
  if (change === "move")
    return {
      ...rect,
      x: limit(rect.x + (upright ? -down : across), 0, size.w - rect.w),
      y: limit(rect.y + (upright ? across : down), 0, size.h - rect.h),
    };
  const right = rect.x + rect.w;
  const w = limit(rect.w + (upright ? down : across), minW, upright ? right : size.w - rect.x);
  const h = limit(rect.h + (upright ? across : down), minH, size.h - rect.y);
  return { ...rect, x: upright ? right - w : rect.x, w, h };
}

const minimum = ({ kind, facing }: Item) => {
  const [w, h] = ITEMS[kind].min;
  return turned(facing) ? ([h, w] as const) : ([w, h] as const);
};

function onWall(item: Item, others: readonly Item[], size: Size) {
  const closed = others.filter(isClosed);
  const isRoom = (x: number, y: number) =>
    x > 0 && y > 0 && x < size.w && y < size.h && !closed.some((area) => covers(area, x, y));
  const [inX, inY] = INWARD[item.facing].map((way) => way * (STEP / 2));
  for (let along = STEP / 2; along < item.w + item.h; along += STEP) {
    const x = item.x + (item.w > 0 ? along : 0);
    const y = item.y + (item.h > 0 ? along : 0);
    if (!isRoom(x + inX, y + inY) || isRoom(x - inX, y - inY)) return false;
  }
  return !others.some(
    (other) =>
      isOpening(other) &&
      other.facing === item.facing &&
      (item.w > 0
        ? other.y === item.y && other.x < item.x + item.w && item.x < other.x + other.w
        : other.x === item.x && other.y < item.y + item.h && item.y < other.y + other.h)
  );
}

type Point = { x: number; y: number };

const centre = ({ x, y, w, h }: Rect): Point => ({ x: x + w / 2, y: y + h / 2 });

function snap(
  item: Item,
  to: Point,
  others: readonly Item[],
  size: Size,
  facings: readonly Facing[] = FACINGS
): Item | null {
  const length = item.w + item.h;
  const closed = others.filter(isClosed);
  let best: Item | null = null;
  let nearest = Infinity;
  for (const facing of facings) {
    const upDown = turned(facing);
    const lines = upDown
      ? [0, size.w, ...closed.flatMap((area) => [area.x, area.x + area.w])]
      : [0, size.h, ...closed.flatMap((area) => [area.y, area.y + area.h])];
    const last = (upDown ? size.h : size.w) - length;
    for (const line of lines)
      for (let start = 0; start <= last; start += STEP) {
        const next: Item = upDown
          ? { ...item, facing, x: line, y: start, w: 0, h: length }
          : { ...item, facing, x: start, y: line, w: length, h: 0 };
        const { x, y } = centre(next);
        const distance = Math.hypot(x - to.x, y - to.y);
        if (distance >= nearest || !onWall(next, others, size)) continue;
        best = next;
        nearest = distance;
      }
  }
  return best;
}

export function shiftItem(
  item: Item,
  others: readonly Item[],
  across: number,
  down: number,
  change: Change,
  upright: boolean,
  size: Size
): Item {
  if (!isOpening(item)) {
    const by = [round(across), round(down)] as const;
    return stretch(item, by, change, upright, size, minimum(item));
  }
  if (change === "move") {
    const { x, y } = centre(item);
    const to = { x: x + (upright ? -down : across), y: y + (upright ? across : down) };
    return snap(item, to, others, size) ?? item;
  }
  const alongScreen = item.w > 0 !== upright;
  const by = alongScreen ? ([round(across), 0] as const) : ([0, round(down)] as const);
  const next = stretch(item, by, "size", upright, size, minimum(item));
  return onWall(next, others, size) ? next : item;
}

export function turnItem(item: Item, others: readonly Item[], size: Size): Item {
  const after = [1, 2, 3].map((by) => ((item.facing + by) % 4) as Facing);
  if (isOpening(item)) {
    for (const facing of after) {
      const next = snap(item, centre(item), others, size, [facing]);
      if (next) return next;
    }
    return item;
  }
  if (item.h > size.w || item.w > size.h) return item;
  const { x, y } = centre(item);
  return {
    ...item,
    facing: after[0],
    x: limit(round(x - item.h / 2), 0, size.w - item.h),
    y: limit(round(y - item.w / 2), 0, size.h - item.w),
    w: item.h,
    h: item.w,
  };
}

export const newItem = (kind: ItemKind, size: Size): Item => {
  const { w, h } = ITEMS[kind];
  return { kind, facing: 0, x: round((size.w - w) / 2), y: isOpening({ kind }) ? size.h : round((size.h - h) / 2), w, h };
};

/** Puts an item in the free spot nearest to where it is now. Null when a door or window fits on no wall. */
export function placeItem(item: Item, others: readonly Item[], size: Size): Item | null {
  if (isOpening(item)) return snap(item, centre(item), others, size);
  const taken = others.filter((other) => !isOpening(other));
  let best = item;
  let nearest = Infinity;
  for (let y = 0; y + item.h <= size.h; y += STEP)
    for (let x = 0; x + item.w <= size.w; x += STEP) {
      const distance = Math.hypot(x - item.x, y - item.y);
      const next = { ...item, x, y };
      if (distance >= nearest || taken.some((other) => overlaps(next, other))) continue;
      best = next;
      nearest = distance;
    }
  return best;
}

/** Moves doors and windows back onto a wall after the walls have changed. */
export function settle(items: readonly Item[], size: Size): Item[] {
  const settled = [...items];
  settled.forEach((item, index) => {
    if (!isOpening(item)) return;
    const others = settled.filter((_, other) => other !== index);
    if (!onWall(item, others, size)) settled[index] = snap(item, centre(item), others, size) ?? item;
  });
  return settled;
}

/** Keeps what touched the far walls against them, and pulls the rest inside. */
export function fitItems(items: readonly Item[], from: Size, to: Size): Item[] {
  return settle(
    items.map((item) => {
      const w = Math.min(item.w, to.w);
      const h = Math.min(item.h, to.h);
      const x = item.x + item.w === from.w ? to.w - w : Math.min(item.x, to.w - w);
      const y = item.y + item.h === from.h ? to.h - h : Math.min(item.y, to.h - h);
      return { ...item, x, y, w, h };
    }),
    to
  );
}

export function parseItem(value: unknown, size: Size): Item | null {
  if (typeof value !== "object" || value === null) return null;
  const { kind, facing, x, y, w, h } = value as Record<string, unknown>;
  if (typeof kind !== "string" || !Object.hasOwn(ITEMS, kind)) return null;
  if (!FACINGS.includes(facing as Facing)) return null;
  if (![x, y, w, h].every((n) => typeof n === "number" && n >= 0 && Number.isInteger(n / STEP)))
    return null;
  const item = { kind, facing, x, y, w, h } as Item;
  const [minW, minH] = minimum(item);
  if (item.w < minW || item.h < minH) return null;
  if (item.x + item.w > size.w || item.y + item.h > size.h) return null;
  if (isOpening(item) && (turned(item.facing) ? item.w : item.h) !== 0) return null;
  return item;
}
