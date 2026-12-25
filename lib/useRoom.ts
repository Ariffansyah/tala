"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { openLink, UNREACHABLE, type Connection, type RoomLink } from "./link";
import { countSeats, parsePeople, type Presence } from "./people";
import { parsePlan, type Plan } from "./plan";
import {
  EMIT_MS,
  NUDGE_COOLDOWN_S,
  parseNudge,
  parseReading,
  STALE_MS,
  type Reading,
  type ZoneReadings,
} from "./readings";

const PLAN_CHECK_MS = 1000;

export function useRoom(code: string, serverPlan: Plan) {
  // Kept here, because refreshing the page for a new plan can reload it and stop a listening phone.
  const [plan, setPlan] = useState(serverPlan);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [readings, setReadings] = useState<ZoneReadings>({});
  const [nudges, setNudges] = useState(0);
  const [asks, setAsks] = useState<Record<string, number>>({});
  const [presence, setPresence] = useState<unknown>(null);
  const [settled, setSettled] = useState(false);
  const [self] = useState(() => Math.random().toString(36).slice(2));
  const link = useRef<RoomLink | null>(null);
  const latestPlan = useRef(plan);

  useEffect(() => {
    latestPlan.current = plan;
  }, [plan]);

  useEffect(() => {
    const seenAt = new Map<string, number>();
    let lastNudge = -Infinity;
    let settling: ReturnType<typeof setTimeout> | undefined;
    let checking: ReturnType<typeof setTimeout> | undefined;

    // Joining and a change can come at the same moment, and one request answers both.
    const checkPlan = () => {
      checking ??= setTimeout(async () => {
        checking = undefined;
        const next = await opened.readPlan();
        if (next && JSON.stringify(next) !== JSON.stringify(latestPlan.current)) setPlan(next);
      }, PLAN_CHECK_MS);
    };

    const opened = openLink(code, self, {
      onReading(payload) {
        const reading = parseReading(payload, latestPlan.current);
        if (!reading) return;
        seenAt.set(reading.zoneId, performance.now());
        setReadings((current) => ({ ...current, [reading.zoneId]: reading }));
      },
      onNudge(payload) {
        const nudge = parseNudge(payload, latestPlan.current);
        if (!nudge) return;
        const now = performance.now();
        if (now - lastNudge < (NUDGE_COOLDOWN_S * 1000) / 2) return;
        lastNudge = now;
        const { zoneId } = nudge;
        if (zoneId) setAsks((all) => ({ ...all, [zoneId]: (all[zoneId] ?? 0) + 1 }));
        else setNudges((count) => count + 1);
      },
      onPeople: setPresence,
      onConnection(next) {
        setConnection(next);
        clearTimeout(settling);
        if (next !== "live") return setSettled(false);
        settling = setTimeout(() => setSettled(true), EMIT_MS * 1.5);
        checkPlan();
      },
      onPlan: checkPlan,
    });
    link.current = opened;

    const prune = setInterval(() => {
      const cutoff = performance.now() - STALE_MS;
      const expired = [...seenAt].filter(([, at]) => at < cutoff).map(([id]) => id);
      if (expired.length === 0) return;
      expired.forEach((id) => seenAt.delete(id));
      setReadings((current) => {
        const next = { ...current };
        expired.forEach((id) => delete next[id]);
        return next;
      });
    }, 1000);

    return () => {
      clearInterval(prune);
      clearTimeout(settling);
      clearTimeout(checking);
      opened.close();
      link.current = null;
    };
  }, [code, self]);

  const actions = useMemo(
    () => ({
      send: async (reading: Reading) => (await link.current?.send(reading)) ?? null,
      sit: (presence: Presence | null) => link.current?.sit(presence),
      nudge: async (zoneId?: string) =>
        link.current?.nudge(zoneId) ?? { message: UNREACHABLE, retryAfter: 0 },
      savePlan: async (next: Plan) => {
        if (!link.current) return UNREACHABLE;
        const problem = await link.current.savePlan(next, latestPlan.current);
        if (problem === null) setPlan(parsePlan(next) ?? next);
        return problem;
      },
    }),
    []
  );

  const people = useMemo(() => parsePeople(presence, plan), [presence, plan]);
  const seats = useMemo(() => countSeats(people), [people]);

  return { plan, connection, settled, readings, nudges, asks, people, seats, self, ...actions };
}

export type Room = ReturnType<typeof useRoom>;
