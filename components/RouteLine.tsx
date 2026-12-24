import { sizeOf, turn, type Plan, type Zone } from "@/lib/plan";
import { entrance, middle } from "@/lib/route";
import { Drawing } from "./PlanSheet";

type Point = { x: number; y: number };

const path = (points: readonly Point[]) =>
  points.map(({ x, y }, index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ");

type Props = { plan: Plan; walked: readonly Zone[]; ahead: readonly Zone[] };

export function RouteLine({ plan, walked, ahead }: Props) {
  const size = sizeOf(plan);
  return (
    <Drawing
      size={size}
      draw={({ upright }) => {
        const place = (point: Point) => (upright ? turn({ ...point, w: 0, h: 0 }, size.w) : point);
        const done = [entrance(plan), ...walked.map(middle)].map(place);
        const coming = ahead.map(middle).map(place);
        const here = done[done.length - 1];
        return (
          <g className="stroke-ink" strokeWidth="2">
            <path d={path(done)} className="fill-none" vectorEffect="non-scaling-stroke" />
            <path
              d={path([here, ...coming])}
              className="fill-none"
              strokeDasharray="3 5"
              vectorEffect="non-scaling-stroke"
            />
            {done.slice(1).map(({ x, y }) => (
              <circle key={`${x} ${y}`} cx={x} cy={y} r="0.26" className="fill-ink" stroke="none" />
            ))}
            {coming.map(({ x, y }, index) => (
              <circle
                key={`${x} ${y}`}
                cx={x}
                cy={y}
                r={index === 0 ? 0.5 : 0.26}
                className="fill-paper"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        );
      }}
    />
  );
}
