"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { openLink, UNREACHABLE, type Connection } from "./link";
import type { Plan } from "./plan";
import {
  countSeats,
  EMIT_MS,
  NUDGE_COOLDOWN_S,
  parseNudge,
  parseReading,
  STALE_MS,
  type Reading,
  type ZoneReadings,
} from "./readings";

export function useRoom(code: string, plan: Plan) {
  const router = useRouter();
  const [connection, setConnection] = useState<Connection>("connecting");
  const [readings, setReadings] = useState<ZoneReadings>({});
  const [nudges, setNudges] = useState(0);
  const [asks, setAsks] = useState<Record<string, number>>({});
  const [presence, setPresence] = useState<unknown>(null);
  const [settled, setSettled] = useState(false);
  const link = useRef<ReturnType<typeof openLink> | null>(null);
  const latestPlan = useRef(plan);

  useEffect(() => {
    latestPlan.current = plan;
  }, [plan]);

  useEffect(() => {
    const seenAt = new Map<string, number>();
    let lastNudge = -Infinity;
    let settling: ReturnType<typeof setTimeout> | undefined;

    const opened = openLink(code, {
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
      onSeats: setPresence,
      onConnection(next) {
        setConnection(next);
        clearTimeout(settling);
        if (next !== "live") return setSettled(false);
        settling = setTimeout(() => setSettled(true), EMIT_MS * 1.5);
        // A failed refresh reloads the page and stops a listening phone, so ask the server first.
        void opened.planChanged(latestPlan.current).then((changed) => {
          if (changed) router.refresh();
        });
      },
      onPlan: () => router.refresh(),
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
      opened.close();
      link.current = null;
    };
  }, [code, router]);

  const actions = useMemo(
    () => ({
      send: (reading: Reading) => link.current?.send(reading),
      sit: (zoneId: string | null) => link.current?.sit(zoneId),
      nudge: async (zoneId?: string) =>
        link.current?.nudge(zoneId) ?? { message: UNREACHABLE, retryAfter: 0 },
      savePlan: async (next: Plan) =>
        link.current ? link.current.savePlan(next) : UNREACHABLE,
    }),
    []
  );

  const seats = useMemo(() => countSeats(presence, plan), [presence, plan]);

  return { plan, connection, settled, readings, nudges, asks, seats, ...actions };
}

export type Room = ReturnType<typeof useRoom>;
