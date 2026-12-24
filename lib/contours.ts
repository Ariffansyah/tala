import { LOUD_AT, MURMUR_AT } from "./classifier.ts";

export type Hill = { x: number; y: number; rx: number; ry: number; level: number };

export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

export const CONTOUR_LEVELS = [
  0.1,
  0.18,
  0.26,
  MURMUR_AT,
  0.45,
  0.55,
  LOUD_AT,
  0.75,
  0.85,
  0.95,
] as const;

const MARGIN = 1;
const BLEND = 2;
const SILENT = 0.02;

const SEPARATE = [
  [],
  [2, 3],
  [1, 2],
  [1, 3],
  [0, 1],
  [0, 1, 2, 3],
  [0, 2],
  [0, 3],
  [3, 0],
  [2, 0],
  [3, 0, 1, 2],
  [1, 0],
  [3, 1],
  [2, 1],
  [3, 2],
  [],
] as const;

const JOINED = { 5: [0, 3, 2, 1], 10: [1, 0, 3, 2] } as const;

export class ContourMap {
  private readonly perUnit: number;
  private readonly columns: number;
  private readonly rows: number;
  private readonly values: Float32Array;
  private readonly next: Int32Array;
  private readonly edges: readonly [top: number, right: number, bottom: number, left: number];

  constructor(width: number, height: number, perUnit = 3) {
    this.perUnit = perUnit;
    this.columns = width * perUnit + 1 + 2 * MARGIN;
    this.rows = height * perUnit + 1 + 2 * MARGIN;
    const nodes = this.columns * this.rows;
    this.values = new Float32Array(nodes);
    this.next = new Int32Array(nodes * 2).fill(-1);
    this.edges = [0, nodes + 1, this.columns, nodes];
  }

  sample(hills: readonly Hill[], seconds: number) {
    const { columns, rows, values, perUnit } = this;
    values.fill(0);
    hills.forEach((hill, index) => {
      if (hill.level < SILENT) return;
      const sway = 0.3 * hill.level;
      const height = BLEND * Math.log(hill.level);
      const across = BLEND / (2 * hill.rx * hill.rx);
      const down = BLEND / (2 * hill.ry * hill.ry);
      for (let row = 0; row < rows; row += 1) {
        const y = (row - MARGIN) / perUnit;
        const shiftX = sway * Math.sin(y * 0.9 + seconds * 0.7 + index * 2.1);
        for (let column = 0; column < columns; column += 1) {
          const x = (column - MARGIN) / perUnit;
          const dx = x - hill.x + shiftX;
          const dy = y - hill.y + sway * Math.cos(x * 0.8 - seconds * 0.6 + index * 1.3);
          values[row * columns + column] += Math.exp(height - across * dx * dx - down * dy * dy);
        }
      }
    });
    for (let node = 0; node < values.length; node += 1) values[node] = Math.sqrt(values[node]);
    for (let column = 0; column < columns; column += 1) {
      values[column] = -1;
      values[(rows - 1) * columns + column] = -1;
    }
    for (let row = 0; row < rows; row += 1) {
      values[row * columns] = -1;
      values[row * columns + columns - 1] = -1;
    }
  }

  outline(level: number, matrix: Matrix): Path2D | null {
    const loops = this.loops(level);
    if (loops.length === 0) return null;
    const [a, b, c, d, e, f] = matrix;
    const path = new Path2D();
    for (const loop of loops) {
      const points = loop.map(([x, y]) => [a * x + c * y + e, b * x + d * y + f] as const);
      const last = points[points.length - 1];
      path.moveTo((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2);
      points.forEach(([x, y], index) => {
        const following = points[(index + 1) % points.length];
        path.quadraticCurveTo(x, y, (x + following[0]) / 2, (y + following[1]) / 2);
      });
      path.closePath();
    }
    return path;
  }

  loops(level: number): [x: number, y: number][][] {
    const { columns, rows, values, next, edges } = this;
    const starts: number[] = [];
    for (let row = 0; row < rows - 1; row += 1)
      for (let column = 0; column < columns - 1; column += 1) {
        const node = row * columns + column;
        const topLeft = values[node];
        const topRight = values[node + 1];
        const bottomLeft = values[node + columns];
        const bottomRight = values[node + columns + 1];
        const shape =
          (topLeft >= level ? 8 : 0) |
          (topRight >= level ? 4 : 0) |
          (bottomRight >= level ? 2 : 0) |
          (bottomLeft >= level ? 1 : 0);
        const joined =
          (shape === 5 || shape === 10) &&
          (topLeft + topRight + bottomLeft + bottomRight) / 4 >= level;
        const segments = joined ? JOINED[shape] : SEPARATE[shape];
        for (let index = 0; index < segments.length; index += 2) {
          const from = node + edges[segments[index]];
          next[from] = node + edges[segments[index + 1]];
          starts.push(from);
        }
      }

    const loops: [number, number][][] = [];
    for (const start of starts) {
      const loop: [number, number][] = [];
      let edge = start;
      while (next[edge] >= 0) {
        loop.push(this.crossing(edge, level));
        const following = next[edge];
        next[edge] = -1;
        edge = following;
      }
      if (loop.length > 2) loops.push(loop);
    }
    return loops;
  }

  private crossing(edge: number, level: number): [number, number] {
    const { columns, values, perUnit } = this;
    const nodes = values.length;
    const vertical = edge >= nodes;
    const node = vertical ? edge - nodes : edge;
    const from = values[node];
    const to = values[node + (vertical ? columns : 1)];
    const along = (level - from) / (to - from);
    const column = node % columns;
    const row = (node - column) / columns;
    return [
      (column + (vertical ? 0 : along) - MARGIN) / perUnit,
      (row + (vertical ? along : 0) - MARGIN) / perUnit,
    ];
  }
}
