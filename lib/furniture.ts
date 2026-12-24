import type { Item } from "./interior.ts";
import type { Rect, Seating } from "./plan.ts";

export type PieceKind = "top" | "seat" | "back" | "soft" | "shelf" | "screen" | "wall" | "stair" | "plant";

export type Piece = Rect & { kind: PieceKind; z: number };

export type Edge = "start" | "end";

const SEAT = 0.52;
const BACK = 0.1;

const piece = (kind: PieceKind, z: number, x: number, y: number, w: number, h: number): Piece => ({
  kind,
  z,
  x,
  y,
  w,
  h,
});

const chair = (cx: number, cy: number, faces: "up" | "down") => [
  piece("seat", 0.48, cx - SEAT / 2, cy - SEAT / 2, SEAT, SEAT),
  piece(
    "back",
    0.95,
    cx - SEAT / 2,
    faces === "up" ? cy + SEAT / 2 - BACK : cy - SEAT / 2,
    SEAT,
    BACK
  ),
];

const flip = <T extends Rect>(rect: T): T => ({
  ...rect,
  x: rect.y,
  y: rect.x,
  w: rect.h,
  h: rect.w,
});

function centers(from: number, length: number, pitch: number) {
  const count = Math.max(1, Math.floor(length / pitch));
  return Array.from({ length: count }, (_, index) => from + ((index + 0.5) * length) / count);
}

function benches(area: Rect, wall: Edge, screens: boolean): Piece[] {
  const depth = 0.85;
  const towardWall = wall === "start" ? -1 : 1;
  return centers(area.y, area.h, 1.9).flatMap((cy) => {
    const middle = cy + towardWall * 0.36;
    return [
      piece("top", 0.75, area.x, middle - depth / 2, area.w, depth),
      ...centers(area.x, area.w, 1.25).flatMap((cx) => [
        ...chair(cx, middle - towardWall * 0.78, wall === "start" ? "up" : "down"),
        ...(screens
          ? [piece("screen", 1.2, cx - 0.36, middle + towardWall * 0.2 - 0.05, 0.72, 0.1)]
          : []),
      ]),
    ];
  });
}

function tables(area: Rect): Piece[] {
  const columns = centers(area.x, area.w, 2.55);
  const rows = centers(area.y, area.h, 2.1);
  const width = Math.min(1.9, area.w / columns.length - 0.5);
  const depth = 0.8;
  return rows.flatMap((cy) =>
    columns.flatMap((cx) => [
      piece("top", 0.75, cx - width / 2, cy - depth / 2, width, depth),
      ...centers(cx - width / 2, width, 0.85).flatMap((x) => [
        ...chair(x, cy - depth / 2 - 0.32, "down"),
        ...chair(x, cy + depth / 2 + 0.32, "up"),
      ]),
    ])
  );
}

function booths(area: Rect): Piece[] {
  return centers(area.y, area.h, 2.3).flatMap((cy) =>
    centers(area.x, area.w, 3.2).flatMap((cx) => [
      piece("back", 1.3, cx - 1.42, cy - 0.85, 0.16, 1.7),
      piece("soft", 0.5, cx - 1.26, cy - 0.85, 0.6, 1.7),
      piece("top", 0.75, cx - 0.48, cy - 0.72, 0.96, 1.44),
      piece("soft", 0.5, cx + 0.66, cy - 0.85, 0.6, 1.7),
      piece("back", 1.3, cx + 1.26, cy - 0.85, 0.16, 1.7),
    ])
  );
}

function pods(area: Rect): Piece[] {
  const thickness = 0.12;
  return centers(area.y, area.h, 3.1).flatMap((cy) =>
    centers(area.x, area.w, 2.3).flatMap((cx) => {
      const halfW = Math.min(1.05, area.w / 2);
      const halfH = Math.min(1.7, area.h / 2);
      const left = cx - halfW;
      const top = cy - halfH;
      return [
        piece("wall", 1.7, left, top, halfW * 2, thickness),
        piece("wall", 1.7, left, top, thickness, halfH * 2),
        piece("top", 0.75, left + 0.28, top + 0.28, halfW * 2 - 0.56, 0.7),
        ...chair(cx, top + 1.35, "up"),
        piece("wall", 1.7, left + halfW * 2 - thickness, top, thickness, halfH * 2),
        piece("wall", 1.7, left, top + halfH * 2 - thickness, halfW * 1.05, thickness),
      ];
    })
  );
}

const sofa = (x: number, y: number, w: number, h: number) => [
  piece("soft", 0.85, x, y, w, 0.24),
  piece("soft", 0.62, x, y + 0.24, 0.2, h - 0.24),
  piece("soft", 0.42, x + 0.2, y + 0.24, w - 0.4, h - 0.24),
  piece("soft", 0.62, x + w - 0.2, y + 0.24, 0.2, h - 0.24),
];

function lounge(area: Rect): Piece[] {
  return centers(area.y, area.h, 2.2).flatMap((cy) =>
    centers(area.x, area.w, 3.3).flatMap((cx) => [
      ...sofa(cx - 1.45, cy - 0.98, 1.95, 0.86),
      piece("top", 0.38, cx - 1.05, cy + 0.16, 1.15, 0.56),
      ...sofa(cx + 0.72, cy - 0.98, 0.86, 0.86),
    ])
  );
}

const shelves = (area: Rect): Piece[] =>
  centers(area.y, area.h, 1.25).map((cy) => piece("shelf", 1.8, area.x, cy - 0.24, area.w, 0.48));

export function furnish(area: Rect, seating: Seating, wall: Edge = "start"): Piece[] {
  if (seating === "open" || area.w <= 0 || area.h <= 0) return [];
  if (area.h > area.w && seating !== "pods" && seating !== "booths")
    return furnish(flip(area), seating, wall).map(flip);
  return arrange(area, seating, wall);
}

function arrange(area: Rect, seating: Exclude<Seating, "open">, wall: Edge): Piece[] {
  switch (seating) {
    case "desks":
      return benches(area, wall, false);
    case "computers":
      return benches(area, wall, true);
    case "tables":
      return tables(area);
    case "booths":
      return booths(area);
    case "pods":
      return pods(area);
    case "lounge":
      return lounge(area);
    case "shelves":
      return shelves(area);
  }
}

function piecesFor(kind: Item["kind"], area: Rect): Piece[] {
  const { x, y, w, h } = area;
  switch (kind) {
    case "door":
    case "window":
    case "closed":
      return [];
    case "wall":
      return [piece("wall", 1.7, x, y, w, h)];
    case "counter":
      return [piece("top", 1, x, y, w, h)];
    case "stairs":
      return [piece("stair", 0.4, x, y, w, h)];
    case "plant":
      return [piece("plant", 1.2, x, y, w, h)];
    default:
      return arrange(area, kind, "start");
  }
}

export function itemPieces({ kind, facing, x, y, w, h }: Item): Piece[] {
  const sideways = facing % 2 === 1;
  const length = sideways ? h : w;
  const depth = sideways ? w : h;
  return piecesFor(kind, { x: 0, y: 0, w: length, h: depth }).map((p) => {
    const back = { x: length - p.x - p.w, y: depth - p.y - p.h };
    switch (facing) {
      case 0:
        return { ...p, x: x + p.x, y: y + p.y };
      case 1:
        return { ...p, x: x + back.y, y: y + p.x, w: p.h, h: p.w };
      case 2:
        return { ...p, x: x + back.x, y: y + back.y };
      case 3:
        return { ...p, x: x + p.y, y: y + back.x, w: p.h, h: p.w };
    }
  });
}

const PER_PERSON = 0.8;
const SPREAD = 0.618;

export function places(pieces: readonly Piece[]) {
  const spots = pieces.flatMap((piece) => {
    const long = Math.max(piece.w, piece.h);
    const isCushion = piece.kind === "soft" && Math.min(piece.w, piece.h) >= 0.4;
    if (piece.kind !== "seat" && !isCushion) return [];
    const across = piece.w >= piece.h;
    return centers(0, long, isCushion ? PER_PERSON : long).map((along) => ({
      x: piece.x + (across ? along : piece.w / 2),
      y: piece.y + (across ? piece.h / 2 : along),
    }));
  });
  return spots
    .map((spot, index) => ({ spot, order: ((index + 0.5) * SPREAD) % 1 }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ spot }) => spot);
}
