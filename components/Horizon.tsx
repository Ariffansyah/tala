"use client";

import { useRef } from "react";
import { stateOf } from "@/lib/classifier";
import { drawPaper } from "@/lib/paper";
import { NUDGE_SHOWN_MS } from "@/lib/readings";
import { HEAT, rippleAt, riseOf } from "@/lib/stack";
import { Terrain, type LevelOf } from "@/lib/terrain";
import { useDark } from "@/lib/theme";
import { useCanvas } from "@/lib/useCanvas";
import { rippleAges, type SignalOf } from "./SoundMap";

const APART = 4;
const WIDE = 5.4;
const TALLEST = 0.5;
const LOW = 0.8;
const GROWS = 1;
const PULSES = 3;
const STILL_AT = 40;

type Props = {
  ids: readonly string[];
  levelOf: LevelOf;
  signalOf?: SignalOf;
  easeMs?: number;
  nudgedAt?: number | null;
};

/** A row of paper hills, one per zone, that rise from the lower edge. */
export function Horizon({ ids, levelOf, signalOf, easeMs = 2500, nudgedAt = null }: Props) {
  const dark = useDark();
  const eased = useRef<{ level: Terrain; heat: Terrain } | null>(null);

  const canvas = useCanvas(({ context, width, height, ratio, now, still }) => {
    eased.current ??= { level: new Terrain(easeMs), heat: new Terrain(easeMs) };
    const { level, heat } = eased.current;
    const moving = [
      level.ease(ids, levelOf, now, still),
      heat.ease(ids, (id) => HEAT[stateOf(levelOf(id))], now, still),
    ].some(Boolean);

    const across = Math.max(2, ids.length) * APART;
    const margin = (across - ids.length * APART) / 2;
    const bottom = (across * height) / width;
    const tall = Math.min(bottom, across * TALLEST);
    const nudged = still || nudgedAt === null ? 1 : (now - nudgedAt) / NUDGE_SHOWN_MS;
    const pulses = Array.from({ length: PULSES }, (_, pulse) => nudged * 1.8 - pulse * 0.3)
      .filter((age) => nudged < 1 && age > 0 && age < 1)
      .map((age) => rippleAt(across / 2, bottom, age, across * 0.6));
    const claps = still
      ? []
      : ids.flatMap((id, index) =>
          rippleAges(signalOf?.(id), now).map((age) =>
            rippleAt(margin + (index + 0.5) * APART, bottom, age, tall)
          )
        );

    drawPaper(context, {
      width,
      height,
      ratio,
      dark,
      seconds: still ? STILL_AT : now / 1000,
      across,
      ripples: [...claps, ...pulses],
      hills: ids.map((id, index) => {
        const h = tall * (LOW + level.height(id) * GROWS);
        return {
          x: margin + (index + 0.5) * APART - WIDE / 2,
          y: bottom - h / 2,
          w: WIDE,
          h,
          rise: riseOf(level.height(id)),
          heat: heat.height(id),
          pale: 0,
        };
      }),
    });
    return !moving && claps.length === 0 && nudged >= 1;
  });

  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />;
}
