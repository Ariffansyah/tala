import type { RoomState } from "@/lib/classifier";
import { rampFor, SHEETS, sheetReach } from "@/lib/stack";

type Stack = { x: number; y: number; r: number; rise: number; state: RoomState };

const RAMP = rampFor(false);
const POINTS = 72;

function sheet({ x, y, r, rise }: Stack, level: number) {
  const reach = sheetReach(rise, level) * r;
  if (reach === 0) return null;
  const points = Array.from({ length: POINTS }, (_, index) => {
    const angle = (index / POINTS) * Math.PI * 2;
    const seed = x + level * 1.7;
    const wobble = 1 + 0.07 * Math.sin(angle * 3 + seed) + 0.04 * Math.sin(angle * 5 + seed * 2);
    const at = (middle: number, side: number) => (middle + side * reach * wobble).toFixed(2);
    return `${at(x, Math.cos(angle))} ${at(y, Math.sin(angle))}`;
  });
  return `M${points.join("L")}Z`;
}

/** The paper stacks as plain shapes, since a canvas does not print sharply. */
export function PrintStack({ stacks, className }: { stacks: readonly Stack[]; className: string }) {
  return (
    <svg
      viewBox="0 0 200 80"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <rect width="200" height="80" fill={RAMP.Quiet[0]} />
      {Array.from({ length: SHEETS }, (_, index) => index + 1).flatMap((level) =>
        stacks.map((stack) => {
          const path = sheet(stack, level);
          return (
            path && (
              <g key={`${stack.x} ${level}`}>
                <path d={path} transform="translate(0.7 1.1)" fill="#07303d" opacity="0.16" />
                <path d={path} fill={RAMP[stack.state][level - 1]} />
              </g>
            )
          );
        })
      )}
    </svg>
  );
}
