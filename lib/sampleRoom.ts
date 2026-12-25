import { clamp, stateOf } from "./classifier.ts";
import { MINUTE_MS } from "./clock.ts";
import { CLOSES, exampleReadings, OPENS } from "./exampleDay.ts";
import { RECENT_MINUTES, type History, type Minute } from "./history.ts";
import type { Presence } from "./people.ts";
import type { Rounds } from "./plan.ts";
import { DEFAULT_PLAN } from "./plan.ts";
import type { Reading } from "./readings.ts";
import type { Entry } from "./studyLog.ts";

// How strong the voices are in each zone of the library plan, and how far that wanders.
const VOICES: Record<string, readonly [middle: number, swing: number, everyMinutes: number]> = {
  "window-row": [0.2, 0.09, 6],
  "quiet-pod": [0.09, 0.05, 9],
  stacks: [0.14, 0.05, 11],
  "center-table": [0.5, 0.1, 5],
  lounge: [0.84, 0.08, 4],
  "corner-booth": [0.55, 0.16, 7],
};

const LEFT_OFF = "stacks";
const LEFT_OFF_MINUTES = 18;
const CALM_MS = 90_000;
const CALM_TO = 0.3;
const MEASURED_MINUTES = 52;

const loudnessOf = (speech: number) => Math.round((30 + speech * 45) * 10) / 10;

function speechAt(zoneId: string, at: number) {
  const [middle, swing, every] = VOICES[zoneId];
  const turn = (at / (every * MINUTE_MS)) * Math.PI * 2;
  return clamp(middle + swing * (Math.sin(turn) * 0.7 + Math.sin(turn * 2.7) * 0.3), 0, 1);
}

/** `askedAt` holds when a zone was asked for quiet: its voices drop, then come back. */
export function sampleReadings(now: number, askedAt: ReadonlyMap<string, number>): Reading[] {
  return Object.keys(VOICES)
    .filter((zoneId) => zoneId !== LEFT_OFF)
    .map((zoneId) => {
      const since = now - (askedAt.get(zoneId) ?? -Infinity);
      const speech = speechAt(zoneId, now) * (since < CALM_MS ? CALM_TO : 1);
      return {
        zoneId,
        dbLevel: loudnessOf(speech),
        speechEnergy: speech,
        state: stateOf(speech),
        timestamp: now,
      };
    });
}

const HOUR_MS = 60 * MINUTE_MS;

// Whole blocks of the clock, so a timer you joined still matches after a reload.
const timerFrom = (now: number, shift: number): Rounds => ({
  startedAt: Math.floor((now - shift) / (2 * HOUR_MS)) * 2 * HOUR_MS + shift,
  focus: 25,
  rest: 5,
  count: 4,
});

export function samplePeople(now: number): Record<string, Presence[]> {
  const pod = timerFrom(now, 0);
  const table = timerFrom(now, HOUR_MS);
  const people: Presence[] = [
    { zoneId: "quiet-pod", timer: pod },
    { zoneId: "quiet-pod", timer: pod, space: { left: "few", at: now - 6 * MINUTE_MS } },
    { zoneId: "window-row", space: { left: "plenty", at: now - 11 * MINUTE_MS } },
    { zoneId: "window-row" },
    { zoneId: "center-table", timer: table },
    { zoneId: "center-table", timer: table },
    { zoneId: "center-table", timer: table },
    { zoneId: "lounge", space: { left: "full", at: now - 3 * MINUTE_MS } },
    { zoneId: "lounge" },
    { zoneId: "corner-booth", space: { left: "few", at: now - 14 * MINUTE_MS } },
  ];
  return Object.fromEntries(people.map((person, index) => [`sample-${index}`, [person]]));
}

export function sampleHistory(now: number): History {
  const recent: Minute[] = Object.keys(VOICES).flatMap((zoneId) =>
    Array.from({ length: RECENT_MINUTES }, (_, ago) => ago)
      .filter((ago) => zoneId !== LEFT_OFF || ago >= LEFT_OFF_MINUTES)
      .map((ago) => {
        const at = now - ago * MINUTE_MS;
        const speechEnergy = speechAt(zoneId, at);
        return { zoneId, at, avgDb: loudnessOf(speechEnergy), speechEnergy };
      })
  );
  const week = Array.from({ length: 7 }, (_, index) => index + 1).flatMap((day) =>
    Array.from({ length: CLOSES - OPENS }, (_, index) => OPENS + index).flatMap((hour) => {
      // Fridays and weekends are calmer.
      const busy = day > 5 ? 0.6 : day === 5 ? 0.8 : 0.9 + (day % 3) * 0.08;
      return Object.values(exampleReadings(hour)).map((reading) => {
        const speechEnergy = clamp((reading?.speechEnergy ?? 0) * busy, 0, 1);
        return {
          zoneId: reading?.zoneId ?? "",
          day,
          hour,
          avgDb: loudnessOf(speechEnergy),
          speechEnergy,
          minutes: MEASURED_MINUTES,
          talk: Math.round(MEASURED_MINUTES * speechEnergy),
          loud: Math.round(MEASURED_MINUTES * speechEnergy ** 2),
        };
      });
    })
  );
  return { recent, week };
}

// Days ago, minutes, quiet minutes and zone.
const STUDIED = [
  [1, 75, 58, "quiet-pod"],
  [1, 25, 24, "stacks"],
  [2, 50, 22, "center-table"],
  [3, 100, 91, "quiet-pod"],
  [4, 25, 17, "window-row"],
  [6, 125, 96, "window-row"],
] as const;

export function sampleLog(now: number): Entry[] {
  return STUDIED.map(([daysAgo, minutes, quiet, zoneId]) => {
    const day = new Date(now);
    day.setDate(day.getDate() - daysAgo);
    day.setHours(16, 0, 0, 0);
    return {
      zone: DEFAULT_PLAN.zones.find(({ id }) => id === zoneId)?.name ?? zoneId,
      endedAt: day.getTime(),
      minutes,
      quiet,
      measured: minutes,
    };
  });
}
