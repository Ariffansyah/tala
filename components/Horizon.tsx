"use client";

import { useRef } from "react";
import { bandsFor } from "@/lib/bands";
import { clamp, LOUD_AT } from "@/lib/classifier";
import { ContourMap, type Hill } from "@/lib/contours";
import { NUDGE_SHOWN_MS } from "@/lib/readings";
import { COOL_LEVEL, FULL_LEVEL, REST_LEVEL, Terrain, type LevelOf } from "@/lib/terrain";
import { mix, readPalette, type Palette } from "@/lib/theme";
import { useCanvas } from "@/lib/useCanvas";
import { ringAges, type SignalOf } from "./SoundMap";

const WIDTH = 32;
const HEIGHT = 12;
const BELOW = 2;
const BESIDE = 3;
const CELLS_PER_UNIT = 5;
const SUNK = 0.7;
const WIDEST = 7;
const WARM_LEVEL = 0.45;
const THIN = 3;
const THICKER = 0.045;
const PULSES = 3;

function lineTone(palette: Palette, level: number) {
  if (level < REST_LEVEL) return mix(palette.edge, palette.quiet, level / REST_LEVEL);
  if (level < WARM_LEVEL)
    return mix(
      palette.quiet,
      palette.murmur,
      clamp((level - COOL_LEVEL) / (WARM_LEVEL - COOL_LEVEL), 0, 1)
    );
  const hot = clamp((level - WARM_LEVEL) / (LOUD_AT - WARM_LEVEL), 0, 1);
  return mix(palette.murmur, palette.loud, hot);
}

type Props = {
  ids: readonly string[];
  levelOf: LevelOf;
  signalOf?: SignalOf;
  easeMs?: number;
  nudgedAt?: number | null;
};

export function Horizon({ ids, levelOf, signalOf, easeMs = 2500, nudgedAt = null }: Props) {
  const tools = useRef<{ map: ContourMap; terrain: Terrain } | null>(null);

  const canvas = useCanvas(({ context, width, height, now, still }) => {
    tools.current ??= {
      map: new ContourMap(WIDTH + BESIDE * 2, HEIGHT + BELOW, CELLS_PER_UNIT),
      terrain: new Terrain(easeMs),
    };
    const { map, terrain } = tools.current;
    const palette = readPalette();
    terrain.ease(ids, levelOf, now, still);

    const spacing = WIDTH / Math.max(1, ids.length);
    const hottest = Math.max(0, ...ids.map((id) => terrain.height(id)));
    const swell = clamp((hottest - COOL_LEVEL) / (FULL_LEVEL - COOL_LEVEL), 0, 1);
    const thickness = THIN + swell * height * THICKER;
    const ground = height - thickness;
    const scaleX = width / WIDTH;
    const scaleY = ground / HEIGHT;
    const centre = (index: number) => (index + 0.5) * spacing;

    const hills: Hill[] = ids.map((id, index) => {
      const level = terrain.height(id);
      return {
        x: centre(index) + BESIDE,
        y: HEIGHT + SUNK,
        rx: Math.min(WIDEST, spacing * 0.47),
        ry: 1.8 + Math.max(0, level - REST_LEVEL) * 3.7,
        level,
      };
    });

    context.clearRect(0, 0, width, height);
    context.save();
    context.beginPath();
    context.rect(0, 0, width, ground);
    context.clip();
    map.sample(hills, still ? 0 : now / 1400);
    for (const band of bandsFor(palette)) {
      const path = map.outline(band.level, [scaleX, 0, 0, scaleY, -BESIDE * scaleX, 0]);
      if (!path) continue;
      context.fillStyle = band.fill;
      context.fill(path);
      context.strokeStyle = band.tone;
      context.lineWidth = band.index ? 2 : 1;
      context.stroke(path);
    }
    context.restore();

    context.strokeStyle = palette.ink;
    if (!still) {
      context.lineWidth = 1.25;
      ids.forEach((id, index) => {
        for (const age of ringAges(signalOf?.(id), now)) {
          context.globalAlpha = (1 - age) ** 1.5 * 0.8;
          context.beginPath();
          context.arc(centre(index) * scaleX, ground, age * height * 0.8, Math.PI, 0);
          context.stroke();
        }
      });
    }

    const nudged = nudgedAt === null ? 1 : (now - nudgedAt) / NUDGE_SHOWN_MS;
    if (!still && nudged < 1) {
      context.lineWidth = 2;
      for (let pulse = 0; pulse < PULSES; pulse += 1) {
        const age = nudged * 1.8 - pulse * 0.3;
        if (age <= 0 || age >= 1) continue;
        context.globalAlpha = (1 - age) ** 1.2;
        context.beginPath();
        context.arc(width / 2, ground, (1 - (1 - age) ** 2) * width * 0.6, Math.PI, 0);
        context.stroke();
      }
    }
    context.globalAlpha = 1;

    context.fillStyle = lineTone(palette, hottest);
    context.fillRect(0, ground, width, thickness);
  });

  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />;
}
