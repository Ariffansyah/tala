"use client";

import { useRef } from "react";
import { drawPaper } from "@/lib/paper";
import { sizeOf, turn, type Plan } from "@/lib/plan";
import type { Reading } from "@/lib/readings";
import type { Signal } from "@/lib/signal";
import { HEAT, rippleAt, riseOf } from "@/lib/stack";
import { heardLevel, Terrain } from "@/lib/terrain";
import { useDark } from "@/lib/theme";
import { useCanvas } from "@/lib/useCanvas";
import { isUpright, SHEET_MARGIN } from "./PlanSheet";

const EASE_MS = 600;
const RIPPLE_UNITS = 4;
const RIPPLE_MS = 1300;
const STILL_AT = 40;

export type SignalOf = (zoneId: string) => Signal | undefined;

export function rippleAges(signal: Signal | undefined, now: number) {
  if (!signal) return [];
  return signal.bursts
    .map((at) => (now - at) / RIPPLE_MS)
    .filter((age) => age >= 0 && age < 1);
}

export type Heard = Pick<Reading, "speechEnergy" | "state"> & { past?: boolean };

type Props = { plan: Plan; heardAt: (zoneId: string) => Heard | undefined; signalOf: SignalOf };

/** One paper stack per zone. A louder zone has a higher, warmer stack. */
export function SoundMap({ plan, heardAt, signalOf }: Props) {
  const dark = useDark();
  const eased = useRef<{ rise: Terrain; heat: Terrain; pale: Terrain } | null>(null);

  const canvas = useCanvas(({ context, width, height, ratio, now, still }) => {
    eased.current ??= {
      rise: new Terrain(EASE_MS),
      heat: new Terrain(EASE_MS),
      pale: new Terrain(EASE_MS),
    };
    const { rise, heat, pale } = eased.current;
    const size = sizeOf(plan);
    const upright = isUpright();
    const ids = plan.zones.map((zone) => zone.id);
    const moving = [
      rise.ease(ids, (id) => riseOf(heardLevel(heardAt(id)?.speechEnergy)), now, still),
      heat.ease(ids, (id) => HEAT[heardAt(id)?.state ?? "Quiet"], now, still),
      pale.ease(ids, (id) => (heardAt(id)?.past ? 1 : 0), now, still),
    ].some(Boolean);
    const zones = plan.zones.map((zone) => (upright ? turn(zone, size.w) : zone));
    const ripples = still
      ? []
      : zones.flatMap(({ id, x, y, w, h }) =>
          rippleAges(signalOf(id), now).map((age) =>
            rippleAt(x + w / 2, y + h / 2, age, RIPPLE_UNITS)
          )
        );
    const across = (upright ? size.h : size.w) + SHEET_MARGIN * 2;
    const edge = (SHEET_MARGIN * width) / across;

    context.save();
    context.beginPath();
    context.rect(edge, edge, width - edge * 2, height - edge * 2);
    context.clip();
    drawPaper(context, {
      width,
      height,
      ratio,
      dark,
      seconds: still ? STILL_AT : now / 1000,
      across,
      left: -SHEET_MARGIN,
      top: -SHEET_MARGIN,
      ripples,
      hills: zones.map(({ id, x, y, w, h }) => ({
        ...{ x, y, w, h },
        rise: rise.height(id),
        heat: heat.height(id),
        pale: pale.height(id),
      })),
    });
    context.restore();
    return !moving && ripples.length === 0;
  });

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}
