import { MURMUR_AT } from "./classifier.ts";
import type { Hill } from "./contours.ts";
import type { Zone } from "./plan.ts";

const SETTLED = 0.0015;
const SPREAD = 0.26;

export const REST_LEVEL = 0.2;
export const COOL_LEVEL = 0.34;
export const FULL_LEVEL = 0.95;

export type LevelOf = (id: string) => number;

export function screenLevel(speech: number, warmth: number) {
  const cool = REST_LEVEL + speech * (COOL_LEVEL - REST_LEVEL);
  return cool + warmth * (FULL_LEVEL - cool);
}

export const heardLevel = (speech: number | undefined) =>
  speech === undefined
    ? 0
    : Math.max(speech, REST_LEVEL + speech * (1 - REST_LEVEL / MURMUR_AT));

export class Terrain {
  private readonly heights = new Map<string, number>();
  private readonly easeMs: number;
  private last: number | null = null;

  constructor(easeMs: number) {
    this.easeMs = easeMs;
  }

  ease(ids: readonly string[], levelOf: LevelOf, now: number, jump: boolean) {
    const elapsed = this.last === null || jump ? Infinity : now - this.last;
    this.last = now;
    const blend = 1 - Math.exp(-elapsed / this.easeMs);
    let moving = false;
    for (const id of ids) {
      const height = this.height(id);
      const next = height + (levelOf(id) - height) * blend;
      if (Math.abs(next - height) > SETTLED) moving = true;
      this.heights.set(id, next);
    }
    return moving;
  }

  height(id: string) {
    return this.heights.get(id) ?? 0;
  }

  hills(zones: readonly Zone[]): Hill[] {
    return zones.map((zone) => ({
      x: zone.x + zone.w / 2,
      y: zone.y + zone.h / 2,
      rx: zone.w * SPREAD,
      ry: zone.h * SPREAD,
      level: this.height(zone.id),
    }));
  }
}
