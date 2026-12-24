import type { RoomState } from "@/lib/classifier";
import { RANK } from "@/lib/readings";

const TONE: Record<RoomState, string> = {
  Quiet: "text-quiet",
  Murmur: "text-murmur",
  Loud: "text-loud",
};

type Props = { state: RoomState; plain?: boolean; className?: string };

export function StateMark({ state, plain = false, className = "size-3" }: Props) {
  return (
    <svg
      viewBox="0 0 12 12"
      className={`shrink-0 fill-current ${plain ? "" : TONE[state]} ${className}`}
      aria-hidden="true"
    >
      {[0, 1, 2].map((bar) => (
        <rect
          key={bar}
          x={bar * 4.5}
          y={8 - bar * 4}
          width="3"
          height={4 + bar * 4}
          opacity={bar <= RANK[state] ? 1 : 0.25}
        />
      ))}
    </svg>
  );
}
