"use client";

import { useEffect, useMemo } from "react";
import { askToNotify, notify } from "./alert";
import { MINUTE_MS } from "./clock";
import { store, useStored } from "./stored";

export type Session = { zoneId: string; startedAt: number; minutes: number };

const keyOf = (code: string) => `tala-session-${code}`;

function parse(value: string | null): Session | null {
  try {
    const session = JSON.parse(value ?? "null") as Partial<Session> | null;
    const { zoneId, startedAt, minutes } = session ?? {};
    return typeof zoneId === "string" && Number.isFinite(startedAt) && Number.isFinite(minutes)
      ? { zoneId, startedAt: Number(startedAt), minutes: Number(minutes) }
      : null;
  } catch {
    return null;
  }
}

export function useSession(code: string) {
  const stored = useStored(keyOf(code));
  const session = useMemo(() => parse(stored), [stored]);

  useEffect(() => {
    if (!session) return;
    const left = session.startedAt + session.minutes * MINUTE_MS - Date.now();
    if (left <= 0) return;
    const timer = setTimeout(
      () => notify("Time for a break", `Your ${session.minutes} minutes are up.`),
      left
    );
    return () => clearTimeout(timer);
  }, [session]);

  return {
    session,
    begin: (zoneId: string, minutes: number) => {
      store(keyOf(code), JSON.stringify({ zoneId, startedAt: Date.now(), minutes }));
      void askToNotify();
    },
    end: () => store(keyOf(code), null),
  };
}
