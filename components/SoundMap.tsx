"use client";

import { useRef } from "react";
import { bandsFor } from "@/lib/bands";
import { ContourMap, type Matrix } from "@/lib/contours";
import { sizeOf, type Plan, type Size } from "@/lib/plan";
import type { Signal } from "@/lib/signal";
import { Terrain, type LevelOf } from "@/lib/terrain";
import { readPalette, type Palette } from "@/lib/theme";
import { useCanvas } from "@/lib/useCanvas";
import { isUpright, SHEET_MARGIN } from "./PlanSheet";

const EASE_MS = 700;
const LIVELY_AT = 0.3;
const RING_UNITS = 3.4;

const RING_MS = 1100;
const EARLIER_DASH = [5, 4];

export type SignalOf = (zoneId: string) => Signal | undefined;

export function ringAges(signal: Signal | undefined, now: number) {
  if (!signal) return [];
  return signal.bursts
    .map((at) => (now - at) / RING_MS)
    .filter((age) => age >= 0 && age < 1);
}

type Props = { plan: Plan; levelOf: LevelOf; earlierLevelOf?: LevelOf; signalOf: SignalOf };

const nothing: LevelOf = () => 0;

export function SoundMap({ plan, levelOf, earlierLevelOf = nothing, signalOf }: Props) {
  const tools = useRef<{
    map: ContourMap;
    size: Size;
    terrain: Terrain;
    earlier: Terrain;
    palette: Palette | null;
    plan: Plan | null;
    rang: boolean;
  } | null>(null);

  const canvas = useCanvas(({ context, width, height, now, resized, still }) => {
    const size = sizeOf(plan);
    tools.current ??= {
      map: new ContourMap(size.w, size.h),
      size,
      terrain: new Terrain(EASE_MS),
      earlier: new Terrain(EASE_MS),
      palette: null,
      plan: null,
      rang: false,
    };
    const kept = tools.current;
    if (kept.size.w !== size.w || kept.size.h !== size.h) {
      kept.map = new ContourMap(size.w, size.h);
      kept.size = size;
    }
    const { map, terrain, earlier } = kept;
    const palette = readPalette();
    const ids = plan.zones.map((zone) => zone.id);
    const moving = [
      terrain.ease(ids, levelOf, now, still),
      earlier.ease(ids, earlierLevelOf, now, still),
    ].some(Boolean);
    const lively = !still && ids.some((id) => terrain.height(id) > LIVELY_AT);
    const rings = still
      ? []
      : plan.zones.flatMap((zone) =>
          ringAges(signalOf(zone.id), now).map((age) => ({
            x: zone.x + zone.w / 2,
            y: zone.y + zone.h / 2,
            age,
          }))
        );
    const changed = resized || kept.palette !== palette || kept.plan !== plan || kept.rang;
    if (!changed && !moving && !lively && rings.length === 0) return;
    kept.palette = palette;
    kept.plan = plan;
    kept.rang = rings.length > 0;

    const upright = isUpright();
    const roomWidth = upright ? size.h : size.w;
    const roomHeight = upright ? size.w : size.h;
    const scale = width / (roomWidth + SHEET_MARGIN * 2);
    const origin = SHEET_MARGIN * scale;
    const matrix: Matrix = upright
      ? [0, -scale, scale, 0, origin, origin + size.w * scale]
      : [scale, 0, 0, scale, origin, origin];

    context.clearRect(0, 0, width, height);
    context.save();
    context.beginPath();
    context.rect(origin, origin, roomWidth * scale, roomHeight * scale);
    context.clip();

    if (ids.some((id) => earlier.height(id) > 0)) {
      map.sample(earlier.hills(plan.zones), 0);
      context.setLineDash(EARLIER_DASH);
      for (const band of bandsFor(palette)) {
        const path = map.outline(band.level, matrix);
        if (!path) continue;
        context.strokeStyle = band.tone;
        context.lineWidth = 1.25;
        context.stroke(path);
      }
      context.setLineDash([]);
    }

    map.sample(terrain.hills(plan.zones), still ? 0 : now / 1000);
    for (const band of bandsFor(palette)) {
      const path = map.outline(band.level, matrix);
      if (!path) continue;
      context.fillStyle = band.fill;
      context.fill(path);
      context.strokeStyle = band.tone;
      context.lineWidth = band.index ? 1.75 : 0.75;
      context.stroke(path);
    }

    const [a, b, c, d, e, f] = matrix;
    context.strokeStyle = palette.ink;
    context.lineWidth = 1.25;
    for (const { x, y, age } of rings) {
      context.globalAlpha = (1 - age) ** 1.5 * 0.8;
      context.beginPath();
      context.arc(
        a * x + c * y + e,
        b * x + d * y + f,
        (0.4 + (1 - (1 - age) ** 3) * RING_UNITS) * scale,
        0,
        Math.PI * 2
      );
      context.stroke();
    }
    context.restore();
  });

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}
