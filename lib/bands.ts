import { LOUD_AT, MURMUR_AT, stateOf } from "./classifier";
import { CONTOUR_LEVELS } from "./contours";
import { mix, type Palette } from "./theme";

export type Band = { level: number; tone: string; fill: string; side: string; index: boolean };

const TONE = { Quiet: "quiet", Murmur: "murmur", Loud: "loud" } as const;
const TINT = [0.1, 0.17, 0.24, 0.26, 0.37, 0.48, 0.46, 0.58, 0.7, 0.82];

const cache = new WeakMap<Palette, Band[]>();

export function bandsFor(palette: Palette): Band[] {
  const known = cache.get(palette);
  if (known) return known;
  const bands = CONTOUR_LEVELS.map((level, position) => {
    const tone = palette[TONE[stateOf(level)]];
    const fill = mix(palette.surface, tone, TINT[position]);
    return {
      level,
      tone,
      fill,
      side: mix(fill, palette["shade-deep"], 0.35),
      index: level === MURMUR_AT || level === LOUD_AT,
    };
  });
  cache.set(palette, bands);
  return bands;
}
