"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MINUTE_MS } from "./clock";
import type { RoomState } from "./classifier";
import { findZone, type Plan } from "./plan";
import { excess, liveCount, Patience, type ZoneReadings } from "./readings";
import type { Period } from "./rules";
import { screenLevel } from "./terrain";
import { useNudgeNotice } from "./useNudgeNotice";
import type { Room } from "./useRoom";

const CHECK_MS = 500;

type Source = Pick<Room, "plan" | "readings" | "nudges" | "settled"> & { period?: Period | null };

const breaksRule = ({ plan, readings }: { plan: Plan; readings: ZoneReadings }) =>
  plan.zones.some((zone) => excess(zone.use, readings[zone.id]?.state ?? "Quiet") > 0);

export function useRoomScreen(source: Source) {
  const { plan, readings, nudges, settled, period } = source;
  const { nudged, nudgedAt } = useNudgeNotice(nudges);
  const [patience] = useState(() => new Patience());
  const [warmth, setWarmth] = useState(0);
  const [calmMinutes, setCalmMinutes] = useState(0);
  const latest = useRef(source);

  useEffect(() => {
    latest.current = source;
  });

  const warmthOf = useCallback(
    (id: string) => {
      const zone = findZone(latest.current.plan, id);
      const state = latest.current.readings[id]?.state;
      return zone ? patience.warmth(zone, state, performance.now()) : 0;
    },
    [patience]
  );

  const levelOf = useCallback(
    (id: string) => {
      const reading = latest.current.readings[id];
      return reading ? screenLevel(reading.speechEnergy, warmthOf(id)) : 0;
    },
    [warmthOf]
  );

  useEffect(() => {
    let calmSince: number | null = null;
    const timer = setInterval(() => {
      const { plan: at, readings: heard } = latest.current;
      const warm = Math.max(0, ...at.zones.map((zone) => warmthOf(zone.id)));
      setWarmth(warm);
      const now = performance.now();
      const calm = warm === 0 && liveCount(at, heard) > 0 && !breaksRule(latest.current);
      calmSince = calm ? (calmSince ?? now) : null;
      setCalmMinutes(calmSince === null ? 0 : Math.floor((now - calmSince) / MINUTE_MS));
    }, CHECK_MS);
    return () => clearInterval(timer);
  }, [warmthOf]);

  const voices = plan.zones.some((zone) => (readings[zone.id]?.state ?? "Quiet") !== "Quiet");

  const headline = nudged
    ? "Someone nearby asked for a little quiet."
    : liveCount(plan, readings) === 0
      ? settled
        ? "Waiting for the first sensor."
        : "Connecting to the room."
      : warmth > 0
        ? "Voices are carrying. A little softer, please."
        : breaksRule(source)
          ? "A few voices."
          : period?.kind === "rest"
            ? "Break time. Talking is fine."
            : voices
              ? "Quiet where it should be."
              : "It’s quiet in here.";

  const mood: RoomState | null =
    liveCount(plan, readings) === 0
      ? null
      : warmth >= 0.5
        ? "Loud"
        : warmth > 0 || breaksRule(source)
          ? "Murmur"
          : "Quiet";

  return { headline, mood, warmth, calmMinutes, levelOf, nudgedAt };
}
