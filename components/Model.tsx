"use client";

import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import { bandsFor } from "@/lib/bands";
import { ContourMap, type Matrix } from "@/lib/contours";
import { furnish, type Piece } from "@/lib/furniture";
import {
  DEFAULT_ITEMS,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  turn,
  type Plan,
  type Rect,
  type Zone,
} from "@/lib/plan";
import { Terrain, type LevelOf } from "@/lib/terrain";
import { mix, readPalette, type Palette } from "@/lib/theme";
import { useCanvas } from "@/lib/useCanvas";
import { ringAges, type SignalOf } from "./SoundMap";

const SPAN = ROOM_WIDTH + ROOM_HEIGHT;
const WALL_HEIGHT = 2.5;
const WALL = 0.34;
const SLAB = 0.45;
const LAYER_FLOOR = 1.05;
const LAYER_STEP = 0.4;
const HEADROOM = 5.6;
const EASE_MS = 700;
const SIDE_STEP = 3;
const UNITS_ACROSS = SPAN + WALL * 4;
const UNITS_DOWN = SPAN / 2 + HEADROOM + SLAB + 0.4;

export const MODEL_RATIO = UNITS_ACROSS / UNITS_DOWN;

type View = { unit: number; left: number; top: number };
type Point = readonly [x: number, y: number];

const project = ({ unit, left, top }: View, u: number, v: number, z = 0): Point => [
  left + (u - v) * unit,
  top + ((u + v) / 2 - z) * unit,
];

const viewFor = (width: number): View => {
  const unit = width / UNITS_ACROSS;
  return { unit, left: (ROOM_WIDTH + WALL * 2) * unit, top: HEADROOM * unit };
};

const above = (view: View, zone: Zone, z: number) =>
  project(view, zone.y + zone.h / 2, ROOM_WIDTH - zone.x - zone.w / 2, z);

export function flagStyle(zone: Zone): CSSProperties {
  const [x, y] = above(viewFor(UNITS_ACROSS), zone, LAYER_FLOOR);
  return { left: `${(x / UNITS_ACROSS) * 100}%`, top: `${(y / UNITS_DOWN) * 100}%` };
}

function polygon(context: CanvasRenderingContext2D, points: readonly Point[], fill: string, stroke?: string) {
  context.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  if (!stroke) return;
  context.strokeStyle = stroke;
  context.stroke();
}

type Faces = { top: string; left: string; right: string; edge: string };

function box(context: CanvasRenderingContext2D, view: View, rect: Rect, from: number, to: number, faces: Faces) {
  const { x: u, y: v, w, h } = rect;
  const at = (du: number, dv: number, z: number) => project(view, u + du, v + dv, z);
  polygon(context, [at(0, h, from), at(w, h, from), at(w, h, to), at(0, h, to)], faces.left, faces.edge);
  polygon(context, [at(w, 0, from), at(w, h, from), at(w, h, to), at(w, 0, to)], faces.right, faces.edge);
  polygon(context, [at(0, 0, to), at(w, 0, to), at(w, h, to), at(0, h, to)], faces.top, faces.edge);
}

function pieceFaces(kind: Piece["kind"], palette: Palette): Faces {
  const edge = mix(palette.surface, palette.ink, 0.5);
  if (kind === "wall")
    return { top: palette.ink, left: palette.raised, right: palette.shade, edge };
  if (kind === "screen") return { top: palette.ink, left: edge, right: edge, edge };
  return { top: palette.raised, left: palette.shade, right: palette["shade-deep"], edge };
}

function drawRoom(context: CanvasRenderingContext2D, view: View, plan: Plan, palette: Palette) {
  const depth = ROOM_HEIGHT;
  const length = ROOM_WIDTH;
  const edge = mix(palette.paper, palette.ink, 0.55);
  context.lineWidth = 0.75;
  context.lineJoin = "round";

  box(context, view, { x: -WALL, y: -WALL, w: depth + WALL * 2, h: length + WALL * 2 }, -SLAB, 0, {
    top: palette.paper,
    left: palette.shade,
    right: palette["shade-deep"],
    edge,
  });

  const zones = plan.zones.map((zone) => turn(zone, ROOM_WIDTH));
  for (const { x, y, w, h } of zones)
    polygon(
      context,
      [
        project(view, x + 0.12, y + 0.12),
        project(view, x + w - 0.12, y + 0.12),
        project(view, x + w - 0.12, y + h - 0.12),
        project(view, x + 0.12, y + h - 0.12),
      ],
      palette.surface
    );

  const face = (from: Point, to: Point, low: number, high: number, fill: string) =>
    polygon(
      context,
      [
        project(view, from[0], from[1], low),
        project(view, to[0], to[1], low),
        project(view, to[0], to[1], high),
        project(view, from[0], from[1], high),
      ],
      fill,
      edge
    );
  face([0, 0], [depth, 0], 0, WALL_HEIGHT, palette.shade);
  face([0, 0], [0, length], 0, WALL_HEIGHT, palette.raised);
  for (const opening of DEFAULT_ITEMS.filter(({ kind }) => kind === "window")) {
    const { y, h } = turn(opening, ROOM_WIDTH);
    face([0, y], [0, y + h], 0.75, 2.05, palette.paper);
    const mullions = Math.round(h / 1.1);
    for (let index = 0; index < mullions; index += 1)
      face(
        [0, y + (index * h) / mullions],
        [0, y + ((index + 1) * h) / mullions],
        0.75,
        2.05,
        mix(palette.paper, palette.quiet, 0.1)
      );
  }
  const cap = (points: readonly Point[]) =>
    polygon(context, points.map(([u, v]) => project(view, u, v, WALL_HEIGHT)), palette.ink);
  cap([
    [-WALL, -WALL],
    [depth + WALL, -WALL],
    [depth + WALL, 0],
    [0, 0],
    [0, length + WALL],
    [-WALL, length + WALL],
  ]);
  face([depth, 0], [depth + WALL, 0], 0, WALL_HEIGHT, palette["shade-deep"]);
  polygon(
    context,
    [
      project(view, -WALL, length + WALL),
      project(view, 0, length + WALL),
      project(view, 0, length + WALL, WALL_HEIGHT),
      project(view, -WALL, length + WALL, WALL_HEIGHT),
    ],
    palette.shade,
    edge
  );
  polygon(
    context,
    [
      project(view, depth + WALL, -WALL),
      project(view, depth + WALL, 0),
      project(view, depth + WALL, 0, WALL_HEIGHT),
      project(view, depth + WALL, -WALL, WALL_HEIGHT),
    ],
    palette["shade-deep"],
    edge
  );

  zones
    .flatMap((zone) =>
      furnish({ x: zone.x + 0.5, y: zone.y + 0.5, w: zone.w - 1, h: zone.h - 1 }, zone.seating)
    )
    .toSorted((a, b) => a.x + a.w / 2 + a.y + a.h / 2 - (b.x + b.w / 2 + b.y + b.h / 2))
    .forEach((piece) => {
      const floor = piece.kind === "screen" ? 0.75 : 0;
      box(context, view, piece, floor, piece.z, pieceFaces(piece.kind, palette));
    });
}

type Props = {
  plan: Plan;
  levelOf: LevelOf;
  signalOf: SignalOf;
  flags: RefObject<HTMLElement | null>;
};

export function Model({ plan, levelOf, signalOf, flags }: Props) {
  const tools = useRef<{
    map: ContourMap;
    terrain: Terrain;
    room: HTMLCanvasElement;
    palette: Palette | null;
    plan: Plan | null;
  } | null>(null);
  const flagged = useRef<HTMLElement[]>([]);

  useEffect(() => {
    flagged.current = [...(flags.current?.querySelectorAll<HTMLElement>("[data-flag]") ?? [])];
  }, [flags, plan]);

  const canvas = useCanvas(({ context, width, height, ratio, now, resized, still }) => {
    tools.current ??= {
      map: new ContourMap(ROOM_WIDTH, ROOM_HEIGHT),
      terrain: new Terrain(EASE_MS),
      room: document.createElement("canvas"),
      palette: null,
      plan: null,
    };
    const kept = tools.current;
    const { map, terrain, room } = kept;
    const palette = readPalette();
    const view = viewFor(width);
    const { unit } = view;

    if (resized || kept.palette !== palette || kept.plan !== plan) {
      room.width = Math.round(width * ratio);
      room.height = Math.round(height * ratio);
      const roomContext = room.getContext("2d");
      if (!roomContext) return;
      roomContext.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawRoom(roomContext, view, plan, palette);
      kept.palette = palette;
      kept.plan = plan;
    }

    terrain.ease(
      plan.zones.map((zone) => zone.id),
      levelOf,
      now,
      still
    );
    context.clearRect(0, 0, width, height);
    context.drawImage(room, 0, 0, width, height);

    const lift = (z: number): Matrix => {
      const [x, y] = project(view, 0, ROOM_WIDTH, z);
      return [unit, -unit / 2, unit, unit / 2, x, y];
    };

    map.sample(terrain.hills(plan.zones), still ? 0 : now / 1000);
    context.lineJoin = "round";
    const thickness = LAYER_STEP * unit;
    bandsFor(palette).forEach((band, layer) => {
      const path = map.outline(band.level, lift(LAYER_FLOOR + layer * LAYER_STEP));
      if (!path) return;
      context.save();
      context.fillStyle = band.side;
      for (let rise = 0; rise < thickness; rise += SIDE_STEP) {
        context.fill(path);
        context.translate(0, -Math.min(SIDE_STEP, thickness - rise));
      }
      context.fillStyle = band.fill;
      context.fill(path);
      context.strokeStyle = band.tone;
      context.lineWidth = band.index ? 1.5 : 0.75;
      context.stroke(path);
      context.restore();
    });

    if (!still) {
      context.strokeStyle = palette.ink;
      context.lineWidth = 1.25;
      for (const zone of plan.zones)
        for (const age of ringAges(signalOf(zone.id), now)) {
          const [x, y] = above(view, zone, LAYER_FLOOR);
          const radius = (0.4 + (1 - (1 - age) ** 3) * 3.6) * unit * Math.SQRT2;
          context.globalAlpha = (1 - age) ** 1.5 * 0.85;
          context.beginPath();
          context.ellipse(x, y, radius, radius / 2, 0, 0, Math.PI * 2);
          context.stroke();
        }
      context.globalAlpha = 1;
    }

    for (const element of flagged.current) {
      const rise = Math.max(0, terrain.height(element.dataset.flag ?? "") * 10 - 0.6) * thickness;
      element.style.setProperty("--rise", `${rise.toFixed(1)}px`);
    }
  });

  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />;
}
