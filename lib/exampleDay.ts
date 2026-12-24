import { stateOf } from "./classifier.ts";
import type { ZoneReadings } from "./readings.ts";

export const OPENS = 8;
export const CLOSES = 22;

const EVERY = 2;

// How strong voices are in each zone of the library plan at 08, 10, 12, 14, 16, 18, 20 and 22.
const VOICES: Record<string, readonly number[]> = {
  "window-row": [0.1, 0.18, 0.42, 0.3, 0.52, 0.4, 0.16, 0.05],
  "quiet-pod": [0.16, 0.1, 0.2, 0.26, 0.38, 0.12, 0.1, 0.12],
  stacks: [0.12, 0.2, 0.1, 0.12, 0.15, 0.3, 0.22, 0.1],
  "center-table": [0.2, 0.45, 0.7, 0.4, 0.66, 0.5, 0.25, 0.1],
  lounge: [0.3, 0.5, 0.85, 0.6, 0.75, 0.7, 0.4, 0.15],
  "corner-booth": [0.15, 0.38, 0.6, 0.8, 0.55, 0.78, 0.6, 0.2],
};

export function exampleReadings(hour: number): ZoneReadings {
  const position = (Math.min(CLOSES, Math.max(OPENS, hour)) - OPENS) / EVERY;
  const index = Math.floor(position);
  return Object.fromEntries(
    Object.entries(VOICES).map(([zoneId, voices]) => {
      const next = voices[index + 1] ?? voices[index];
      const speechEnergy = voices[index] + (next - voices[index]) * (position - index);
      const reading = {
        zoneId,
        speechEnergy,
        dbLevel: 30 + speechEnergy * 45,
        state: stateOf(speechEnergy),
        timestamp: 0,
      };
      return [zoneId, reading];
    })
  );
}
