import type { RoomState } from "./classifier.ts";
import { REST_LEVEL } from "./terrain.ts";

export const SHEETS = 7;

type Ramp = Record<RoomState, readonly string[]>;

const DAY: Ramp = {
  Quiet: ["#e7f2f0", "#b3ddd9", "#66bbba", "#218f96", "#0b6375", "#094057", "#08263c"],
  Murmur: ["#fcf1de", "#fcd9a3", "#fbb662", "#f28f36", "#d96624", "#a6421c", "#6b2414"],
  Loud: ["#feece7", "#fcc7ba", "#f99482", "#ec5752", "#c92938", "#91122e", "#590821"],
};

// At night the sheets get lighter towards the top, so a loud table still stands out.
const NIGHT: Ramp = {
  Quiet: ["#0b2f3b", "#0f4552", "#14606d", "#218087", "#4aa3a3", "#86c7c3", "#c6e8e2"],
  Murmur: ["#33251a", "#573517", "#8a4c18", "#c06a20", "#e88f38", "#f9b966", "#fcdfae"],
  Loud: ["#371820", "#5c1c2a", "#8e2434", "#c43842", "#ea5f59", "#f7968a", "#fcccc2"],
};

export const rampFor = (dark: boolean) => (dark ? NIGHT : DAY);

export const HEAT: Record<RoomState, number> = { Quiet: 0, Murmur: 0.5, Loud: 1 };

export type Hill = {
  x: number;
  y: number;
  w: number;
  h: number;
  /** How high the stack is, 0 to about 1. */
  rise: number;
  heat: number;
  /** 1 for a zone that was measured earlier: its paper has no colour. */
  pale: number;
};

export type Ripple = { x: number; y: number; radius: number; lift: number };

export const riseOf = (level: number) => Math.min(1, level / REST_LEVEL) * (0.3 + 0.78 * level);

export const FALLOFF = 1.55;

/** How far a sheet reaches from the middle of its zone, where 1 is the zone's edge. */
export function sheetReach(rise: number, sheet: number) {
  const over = (rise * SHEETS) / sheet;
  return over > 1 ? Math.sqrt(Math.log(over) / FALLOFF) : 0;
}

export const rippleAt = (x: number, y: number, age: number, reach: number): Ripple => ({
  x,
  y,
  radius: (1 - (1 - age) ** 2) * reach,
  lift: 0.15 * (1 - age),
});
