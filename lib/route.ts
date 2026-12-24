import { itemsOf, sizeOf, type Plan, type Rect } from "./plan.ts";

type Point = { x: number; y: number };

export const middle = (zone: Rect): Point => ({ x: zone.x + zone.w / 2, y: zone.y + zone.h / 2 });

export function entrance(plan: Plan): Point {
  const door = itemsOf(plan).find(({ kind }) => kind === "door");
  const { w, h } = sizeOf(plan);
  return door ? middle(door) : { x: w / 2, y: h };
}

export function walkingOrder<T extends Rect>(zones: readonly T[], from: Point): T[] {
  const left = [...zones];
  const order: T[] = [];
  let at = from;
  while (left.length > 0) {
    const distance = (zone: T) => Math.hypot(middle(zone).x - at.x, middle(zone).y - at.y);
    const next = left.reduce((near, zone) => (distance(zone) < distance(near) ? zone : near));
    left.splice(left.indexOf(next), 1);
    order.push(next);
    at = middle(next);
  }
  return order;
}
