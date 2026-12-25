import type { CSSProperties } from "react";
import { furnish, itemPieces, places, type Edge, type Piece } from "@/lib/furniture";
import { covers, isOpening, type Item } from "@/lib/interior";
import {
  itemsOf,
  labelBelow,
  sizeOf,
  turn,
  type Plan,
  type Rect,
  type Size,
  type Zone,
  type ZoneUse,
} from "@/lib/plan";

export const SHEET_MARGIN = 0.4;

export const planShape = (size: Size) =>
  ({ "--long": size.w + SHEET_MARGIN * 2, "--short": size.h + SHEET_MARGIN * 2 }) as CSSProperties;

export const isUpright = () => !matchMedia("(width >= 40rem)").matches;

const WALL = 0.36;
const LABEL_BAND = 1.5;

function pieces(zone: Zone, width: number, height: number): Piece[] {
  const vertical = zone.h - 1.8 > zone.w - 1;
  const wall: Edge = vertical
    ? zone.x + zone.w === width
      ? "end"
      : "start"
    : zone.y + zone.h === height
      ? "end"
      : "start";
  return furnish(
    {
      x: zone.x + 0.5,
      y: zone.y + (labelBelow(zone) ? 0.3 : LABEL_BAND),
      w: zone.w - 1,
      h: zone.h - LABEL_BAND - 0.3,
    },
    zone.seating,
    wall
  );
}

export const FLOOR: Record<ZoneUse, string> = {
  silent: "fill-floor-silent",
  quiet: "fill-floor-quiet",
  group: "fill-floor-group",
};

const PIECE_CLASS: Record<Piece["kind"], string> = {
  top: "fill-raised stroke-ink/45",
  seat: "fill-raised stroke-ink/40",
  back: "fill-ink/55",
  soft: "fill-raised stroke-ink/45",
  shelf: "fill-raised stroke-ink/45",
  screen: "fill-ink/75",
  wall: "fill-ink",
  stair: "fill-raised stroke-ink/45",
  plant: "fill-raised stroke-ink/45",
};

const PIECE_RADIUS: Partial<Record<Piece["kind"], number>> = {
  top: 0.12,
  seat: 0.18,
  soft: 0.2,
  shelf: 0.08,
};

function Furniture({ piece }: { piece: Piece }) {
  const { x, y, w, h, kind } = piece;
  const across = w > h;
  const lines = kind === "shelf" || kind === "stair" ? Math.floor((across ? w : h) / 0.42) : 0;
  return (
    <>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={kind === "plant" ? Math.min(w, h) / 2 : (PIECE_RADIUS[kind] ?? 0)}
        className={PIECE_CLASS[kind]}
        vectorEffect="non-scaling-stroke"
      />
      {Array.from({ length: lines }, (_, index) => {
        const at = ((index + 1) * (across ? w : h)) / (lines + 1);
        return (
          <line
            key={index}
            x1={across ? x + at : x}
            x2={across ? x + at : x + w}
            y1={across ? y : y + at}
            y2={across ? y + h : y + at}
            className="stroke-ink/30"
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
    </>
  );
}

function Opening({ item, place }: { item: Item; place: (rect: Rect) => Rect }) {
  const { kind, facing, x, y } = item;
  const flat = item.w > 0;
  const length = item.w + item.h;
  const inward = facing === 0 || facing === 3 ? 1 : -1;
  const strip = (from: number, thickness: number) => {
    const start = inward === 1 ? from - WALL : WALL - from - thickness;
    return place(
      flat
        ? { x, y: y + start, w: length, h: thickness }
        : { x: x + start, y, w: thickness, h: length }
    );
  };
  const at = (along: number, into: number) => {
    const point = place(
      flat
        ? { x: x + along, y: y + into * inward, w: 0, h: 0 }
        : { x: x + into * inward, y: y + along, w: 0, h: 0 }
    );
    return `${point.x} ${point.y}`;
  };
  const gap = strip(0, WALL);
  const clockwise = facing === 0 || facing === 1;
  return (
    <>
      <rect x={gap.x} y={gap.y} width={gap.w} height={gap.h} className="fill-paper" />
      {kind === "window" &&
        [0.06, 0.18].map((from) => {
          const pane = strip(from, 0.12);
          return (
            <rect
              key={from}
              x={pane.x}
              y={pane.y}
              width={pane.w}
              height={pane.h}
              className="fill-floor-silent stroke-ink"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      {kind === "door" && (
        <>
          <path
            d={`M${at(length, 0)} A${length} ${length} 0 0 ${clockwise ? 1 : 0} ${at(0, length)}`}
            className="fill-none stroke-ink/35"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={`M${at(0, 0)} L${at(0, length)}`}
            className="fill-none stroke-ink"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
    </>
  );
}

type ShellProps = { size: Size; items: readonly Item[]; place: (rect: Rect) => Rect };

function Shell({ size, items, place }: ShellProps) {
  const closed = items.filter(({ kind }) => kind === "closed");
  const walls = [
    { x: -WALL, y: -WALL, w: size.w + WALL * 2, h: WALL },
    { x: -WALL, y: size.h, w: size.w + WALL * 2, h: WALL },
    { x: -WALL, y: 0, w: WALL, h: size.h },
    { x: size.w, y: 0, w: WALL, h: size.h },
    ...closed,
  ];
  const outside = closed.map((area) => {
    const left = area.x === 0 ? -SHEET_MARGIN : area.x + WALL;
    const top = area.y === 0 ? -SHEET_MARGIN : area.y + WALL;
    const right = area.x + area.w === size.w ? size.w + SHEET_MARGIN : area.x + area.w - WALL;
    const bottom = area.y + area.h === size.h ? size.h + SHEET_MARGIN : area.y + area.h - WALL;
    return { x: left, y: top, w: right - left, h: bottom - top };
  });
  const fill = (rects: readonly Rect[], className: string) =>
    rects.map(place).map(({ x, y, w, h }, index) => (
      <rect key={index} x={x} y={y} width={w} height={h} className={className} />
    ));
  return (
    <g>
      {fill(walls, "fill-ink")}
      {fill(outside, "fill-paper")}
      {items.filter(isOpening).map((item, index) => (
        <Opening key={index} item={item} place={place} />
      ))}
    </g>
  );
}

type Orientation = { upright: boolean };

type DrawingProps = { size: Size; draw: (orientation: Orientation) => React.ReactNode };

export function Drawing({ size, draw }: DrawingProps) {
  return [false, true].map((upright) => {
    const width = upright ? size.h : size.w;
    const height = upright ? size.w : size.h;
    return (
      <svg
        key={String(upright)}
        viewBox={`${-SHEET_MARGIN} ${-SHEET_MARGIN} ${width + SHEET_MARGIN * 2} ${height + SHEET_MARGIN * 2}`}
        className={`pointer-events-none absolute inset-0 size-full ${upright ? "plan-tall" : "plan-wide"}`}
        aria-hidden="true"
      >
        {draw({ upright })}
      </svg>
    );
  });
}

const PERSON = 0.21;
const FLOOR_RADIUS = 0.5;

type SheetProps = { plan: Plan; layer: "floor" | "drawing"; seats?: Record<string, number> };

export function Sheet({ plan, layer, seats, upright }: SheetProps & Orientation) {
  const size = sizeOf(plan);
  const items = itemsOf(plan);
  const width = upright ? size.h : size.w;
  const height = upright ? size.w : size.h;
  const place = <T extends Rect>(rect: T) => (upright ? turn(rect, size.w) : rect);
  if (layer === "floor")
    return plan.zones.map(place).map((zone) => (
      <rect
        key={zone.id}
        x={zone.x + 0.12}
        y={zone.y + 0.12}
        width={zone.w - 0.24}
        height={zone.h - 0.24}
        rx={FLOOR_RADIUS}
        className={FLOOR[zone.use]}
      />
    ));

  const closed = items.filter(({ kind }) => kind === "closed").map(place);
  const placed = items.map((item) => ({ item, pieces: itemPieces(item).map(place) }));
  const zones = plan.zones.map((zone) => ({ zone, own: pieces(place(zone), width, height) }));
  return (
    <>
      {[...zones.flatMap(({ own }) => own), ...placed.flatMap(({ pieces: own }) => own)].map(
        (piece, index) => (
          <Furniture key={index} piece={piece} />
        )
      )}
      {zones.map(({ zone, own }) => {
        const inside = placed.filter(({ item }) =>
          covers(zone, item.x + item.w / 2, item.y + item.h / 2)
        );
        return places([...own, ...inside.flatMap(({ pieces: more }) => more)])
          .filter(({ x, y }) => !closed.some((area) => covers(area, x, y)))
          .slice(0, seats?.[zone.id] ?? 0)
          .map(({ x, y }) => (
            <circle
              key={`${zone.id} ${x} ${y}`}
              cx={x}
              cy={y}
              r={PERSON}
              className="fill-ink"
              data-person=""
            />
          ));
      })}
      <Shell size={size} items={items} place={place} />
    </>
  );
}

export function PlanSheet(props: SheetProps) {
  return (
    <Drawing
      size={sizeOf(props.plan)}
      draw={({ upright }) => <Sheet {...props} upright={upright} />}
    />
  );
}
