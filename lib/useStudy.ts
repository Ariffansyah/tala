"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { askToNotify, notify } from "./alert";
import { clockTime, minutesText } from "./clock";
import { sessionReport, type History } from "./history";
import { findZone, type Plan, type Rounds } from "./plan";
import { SAMPLE_CODE } from "./readings";
import { sampleLog } from "./sampleRoom";
import {
  finished,
  minutesIn,
  parseSession,
  phaseAt,
  stretches,
  type Session,
  type Stretch,
} from "./session";
import { eraseStored, readStored, store, storedUnder, useStored, useStoredUnder } from "./stored";
import { MAX_ENTRIES, parseGoal, parseLog, type Entry, type PlacedEntry } from "./studyLog";
import { useNow } from "./useNow";

const LOG = "tala-log-";
const GOAL = "tala-goal";
const SESSION = "tala-session-";
const sessionKey = (code: string) => SESSION + code;

export type Pace = Omit<Rounds, "startedAt">;

const read = (code: string) => parseSession(readStored(sessionKey(code)));
const write = (code: string, session: Session | null) =>
  store(sessionKey(code), session && JSON.stringify(session));

/** The timer at your seat and the log it fills. Both stay in this browser. */
export function useStudy(code: string, plan: Plan, history: History | null, checkedAt: number) {
  const stored = useStored(sessionKey(code));
  const session = useMemo(() => parseSession(stored), [stored]);
  const [turns, setTurns] = useState(0);

  const keep = useCallback(
    (from: Session, rounds: readonly Stretch[], room = code) => {
      const here = room === code;
      const zone = (here && findZone(plan, from.zoneId)?.name) || from.zoneId;
      const entries = rounds.flatMap((round): Entry[] => {
        const minutes = minutesIn(round);
        if (minutes < 1) return [];
        const { Quiet: quiet, measured } = sessionReport(
          here && history ? history.recent : [],
          from.zoneId,
          round.from,
          round.to
        );
        return [{ zone, endedAt: round.to, minutes, quiet, measured }];
      });
      if (entries.length === 0) return;
      const before = parseLog(readStored(LOG + room));
      const log = [...entries.toReversed(), ...before].slice(0, MAX_ENTRIES);
      store(LOG + room, JSON.stringify(log));
    },
    [code, plan, history]
  );

  useEffect(() => {
    // Another tab may have logged these rounds already, so read what is stored right now.
    const current = read(code);
    if (!current) return;
    // A round is logged once, so wait for readings that are newer than its end.
    const { over, rounds } = finished(current, checkedAt);
    if (over <= current.logged) return;
    keep(current, rounds);
    write(code, { ...current, logged: over });
  }, [code, session, checkedAt, keep]);

  useEffect(() => {
    const phase = session && phaseAt(session, Date.now());
    if (!phase) return;
    const timer = setTimeout(() => {
      const next = phaseAt(session, Date.now());
      if (!next) notify("All rounds are done", "Your minutes are in your study week.");
      else if (next.kind === "rest")
        notify("Time for a break", `Round ${next.round} is done. Back at ${clockTime(next.endsAt)}.`);
      else notify("Back to it", `Round ${next.round} of ${next.count}, ${minutesText(session.focus)}.`);
      setTurns((count) => count + 1);
    }, phase.endsAt - Date.now() + 50);
    return () => clearTimeout(timer);
  }, [session, turns]);

  const actions = useMemo(() => {
    const keepRunning = (now: number) => {
      const current = read(code);
      if (current) keep(current, stretches(current, now).slice(current.logged));
      return current;
    };
    // Nobody studies in two rooms at once, so a timer left on elsewhere ends here.
    const endElsewhere = (now: number) => {
      if (code === SAMPLE_CODE) return;
      for (const key of storedUnder(SESSION)) {
        const room = key.slice(SESSION.length);
        const other = room === code || room === SAMPLE_CODE ? null : read(room);
        if (!other) continue;
        keep(other, stretches(other, now).slice(other.logged), room);
        write(room, null);
      }
    };
    const start = (session: Session) => {
      keepRunning(session.from);
      endElsewhere(session.from);
      write(code, session);
      void askToNotify();
    };
    return {
      begin(zoneId: string, pace: Pace) {
        const now = Date.now();
        start({ ...pace, startedAt: now, zoneId, from: now, logged: 0 });
      },
      join(zoneId: string, { startedAt, focus, rest, count }: Rounds) {
        const now = Date.now();
        const session = { startedAt, focus, rest, count, zoneId, from: now, logged: 0 };
        start({ ...session, logged: finished(session, now).over });
      },
      move(zoneId: string) {
        const now = Date.now();
        const before = read(code);
        const over = before && !phaseAt(before, now);
        if (before?.zoneId === zoneId && !over) return;
        const current = keepRunning(now);
        if (over) write(code, null);
        else if (current)
          write(code, { ...current, zoneId, from: now, logged: finished(current, now).over });
      },
      end() {
        keepRunning(Date.now());
        write(code, null);
      },
    };
  }, [code, keep]);

  return { session, ...actions };
}

export type Study = ReturnType<typeof useStudy>;

/** Every log on this device. The sample room only shows its own, with made-up days. */
export function useStudyLog(code: string) {
  const all = useStoredUnder(LOG);
  const goal = parseGoal(useStored(GOAL));
  const today = useNow(3_600_000);
  const entries = useMemo((): PlacedEntry[] => {
    const logs = Object.entries(JSON.parse(all) as Record<string, string>)
      .map(([key, value]) => ({ room: key.slice(LOG.length), log: parseLog(value) }))
      .filter(({ room }) => (room === SAMPLE_CODE) === (code === SAMPLE_CODE));
    if (code === SAMPLE_CODE && today > 0) logs.push({ room: code, log: sampleLog(today) });
    return logs
      .flatMap(({ room, log }) => log.map((entry) => ({ ...entry, room })))
      .toSorted((a, b) => b.endedAt - a.endedAt);
  }, [all, code, today]);

  return {
    entries,
    goal,
    setGoal: (minutes: number | null) => store(GOAL, minutes === null ? null : String(minutes)),
    erase: code === SAMPLE_CODE ? null : () => eraseStored(LOG),
  };
}

export type StudyLog = ReturnType<typeof useStudyLog>;
