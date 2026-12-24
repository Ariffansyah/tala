"use client";

import { useState } from "react";
import { MINUTE_MS } from "@/lib/clock";
import { DEFAULT_PLAN } from "@/lib/plan";
import type { ZoneReadings } from "@/lib/readings";
import { heardLevel } from "@/lib/terrain";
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

const LESSONS = [
  ["quiet-pod", "Gold label", "The best spot right now for what you asked for."],
  ["window-row", "Dark dots", "People who checked in with Sit here. A dot is not a count of free chairs."],
  ["center-table", "Amber rings", "Low voices. The more rings, the stronger the voices are."],
  ["corner-booth", "Red centre", "People are talking. This is a group zone, so here that is fine."],
  ["stacks", "Dashed rings", "Measured earlier, and no phone is listening now. The label says how long ago."],
  ["lounge", "No rings", "Nobody has measured here lately, so Tala does not guess."],
] as const;

const levelOf = (id: string) => heardLevel(READINGS[id]?.speechEnergy);
const signalOf = () => undefined;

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
          levelOf={levelOf}
          signalOf={signalOf}
          selected={selected}
          best="quiet-pod"
          onSelect={setSelected}
        />
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
          <span>Floor colour is the house rule:</span>
          <FloorKey />
        </div>
        <figcaption className="mt-3 text-sm text-muted">
          An example with made-up readings. Every other map in Tala shows real ones.
        </figcaption>
      </div>
      <ul className="self-start border-b border-line">
        {LESSONS.map(([zoneId, title, text]) => (
          <li key={zoneId} className="border-t border-line">
            <button
              type="button"
              aria-pressed={zoneId === selected}
              onClick={() => setSelected(zoneId)}
              className="zone-row w-full px-3 py-2.5 text-left"
            >
              <span className="block font-medium">{title}</span>
              <span className="mt-0.5 block text-sm text-muted">{text}</span>
            </button>
          </li>
        ))}
      </ul>
    </figure>
  );
}
