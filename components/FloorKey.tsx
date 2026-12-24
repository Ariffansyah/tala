import type { ZoneUse } from "@/lib/plan";

const KEY: [ZoneUse, string, string][] = [
  ["silent", "bg-floor-silent", "No talking"],
  ["quiet", "bg-floor-quiet", "Low voices"],
  ["group", "bg-floor-group", "Talking is fine"],
];

export function FloorKey() {
  return KEY.map(([use, tone, name]) => (
    <span key={use} className="flex items-center gap-2">
      <span className={`size-4 rounded-sm border border-edge ${tone}`} aria-hidden="true" />
      {name}
    </span>
  ));
}
