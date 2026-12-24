"use client";

import { useEffect, useState } from "react";
import { askToNotify, notify } from "./alert";
import { MINUTE_MS } from "./clock";
import { findZone, type Plan } from "./plan";
import type { ZoneReadings } from "./readings";

export const CALM_MINUTES = 2;

export function useQuietAlert(plan: Plan, readings: ZoneReadings) {
  const [watched, setWatched] = useState<string | null>(null);
  const [calm, setCalm] = useState<string | null>(null);
  const zone = findZone(plan, watched);
  const name = zone?.name;
  const quiet = watched !== null && readings[watched]?.state === "Quiet";

  useEffect(() => {
    if (!quiet || !name) return;
    const timer = setTimeout(() => {
      setWatched(null);
      setCalm(watched);
      notify(`${name} is quiet now`, `It has been calm there for ${CALM_MINUTES} minutes.`);
    }, CALM_MINUTES * MINUTE_MS);
    return () => clearTimeout(timer);
  }, [quiet, name, watched]);

  const calmZone = findZone(plan, calm);
  const calmName = calmZone?.name;
  useEffect(() => {
    if (!calmName) return;
    const before = document.title;
    document.title = `Quiet now: ${calmName}`;
    return () => {
      document.title = before;
    };
  }, [calmName]);

  return {
    watched: zone?.id ?? null,
    calmZone,
    watch: (zoneId: string | null) => {
      setCalm(null);
      setWatched(zoneId);
      if (zoneId) void askToNotify();
    },
    dismiss: () => setCalm(null),
  };
}

export type QuietAlert = ReturnType<typeof useQuietAlert>;
