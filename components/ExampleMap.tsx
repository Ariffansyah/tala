"use client";

import { useState } from "react";
import { MINUTE_MS } from "@/lib/clock";
import type { Spaces } from "@/lib/people";
import { DEFAULT_PLAN } from "@/lib/plan";
import type { ZoneReadings } from "@/lib/readings";
import { FloorKey } from "./FloorKey";
import { FloorPlan } from "./FloorPlan";

const NOW = 60 * MINUTE_MS;

const heard = (
  zoneId: string,
  dbLevel: number,
  speechEnergy: number,
  state: "Quiet" | "Murmur" | "Loud",
  minutesAgo = 0
) => ({ [zoneId]: { zoneId, dbLevel, speechEnergy, state, timestamp: NOW - minutesAgo * MINUTE_MS } });

const READINGS: ZoneReadings = {
  ...heard("quiet-pod", 35, 0.08, "Quiet"),
  ...heard("window-row", 41, 0.2, "Quiet"),
  ...heard("center-table", 54, 0.48, "Murmur"),
  ...heard("corner-booth", 66, 0.8, "Loud"),
};
const EARLIER = heard("stacks", 38, 0.15, "Quiet", 9);
const SEATS = { "window-row": 4 };
const SPACES: Spaces = { "window-row": { left: "few", at: NOW } };

const LESSONS = [
  ["quiet-pod", "Dark label", "The best seat right now for what you asked for."],
  ["window-row", "Dots and “A few seats”", "Dots are people who checked in. How many seats are left comes from them, with one tap."],
  ["center-table", "Amber paper", "Low voices. The more sheets, the stronger the voices are."],
  ["corner-booth", "A high red stack", "People are talking. This is a group spot, so here that is fine."],
  ["stacks", "Grey paper", "Measured earlier, and no phone is listening now. The label says how long ago."],
  ["lounge", "Bare floor", "Nobody has measured here lately, so Tala does not guess."],
] as const;

export function ExampleMap() {
  const [selected, setSelected] = useState<string>("quiet-pod");
  return (
    <figure className="grid gap-x-10 gap-y-6 xl:grid-cols-[3fr_2fr]">
      <div>
        <FloorPlan
          plan={DEFAULT_PLAN}
          readings={READINGS}
          earlier={EARLIER}
          now={NOW}
          seats={SEATS}
          spaces={SPACES}
          selected={selected}
          best="quiet-pod"
          onSelect={setSelected}
        />
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
          <span>Floor colour is the house rule:</span>
          <FloorKey />
        </div>
        <figcaption className="mt-3 text-sm text-muted">
          An example with made-up readings.
        </figcaption>
      </div>
      <ul className="grid gap-1 self-start">
        {LESSONS.map(([zoneId, title, text]) => (
          <li key={zoneId}>
            <button
              type="button"
              aria-pressed={zoneId === selected}
              onClick={() => setSelected(zoneId)}
              className="zone-row w-full px-3 py-2.5 text-left"
            >
              <span className="block font-bold">{title}</span>
              <span className="mt-0.5 block text-sm text-muted">{text}</span>
            </button>
          </li>
        ))}
      </ul>
    </figure>
  );
}
