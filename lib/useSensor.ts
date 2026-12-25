"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { phoneProof } from "./phone";
import { EMIT_MS, readingFrom, SAMPLE_CODE, type Reading, type ZoneAverage } from "./readings";
import { store, useStored } from "./stored";
import { useAcoustics } from "./useAcoustics";
import { useWakeLock } from "./useWakeLock";

const SAVE_EVERY_MS = 60_000;
const MIN_COUNT = 5;
const ALREADY_SAVED = 429;

const placeKey = (code: string) => `tala-listening-${code}`;

type Tally = { zoneId: string; since: number; count: number; db: number; speech: number };

export function useSensor(code: string, send: (reading: Reading) => Promise<string | null>) {
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [saved, setSaved] = useState(0);
  const [refused, setRefused] = useState<string | null>(null);
  const emittedAt = useRef(-Infinity);
  const tally = useRef<Tally | null>(null);
  const latest = useRef<Reading | null>(null);
  const lastPlace = useStored(placeKey(code), "sessionStorage");

  const save = useCallback(async (average: ZoneAverage) => {
    if (code === SAMPLE_CODE) return true;
    try {
      const response = await fetch(`/api/rooms/${code}/readings`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...average, ...phoneProof(code) }),
        keepalive: true,
      });
      if (response.ok) setSaved((count) => count + 1);
      return response.ok || response.status === ALREADY_SAVED;
    } catch (error) {
      console.warn("Zone average was not saved", error);
      return false;
    }
  }, [code]);

  const flush = useCallback(() => {
    const current = tally.current;
    tally.current = null;
    if (!current || current.count < MIN_COUNT) return;
    void save({
      zoneId: current.zoneId,
      avgDb: current.db / current.count,
      speechEnergy: current.speech / current.count,
    });
  }, [save]);

  useEffect(() => {
    const onHidden = () => {
      if (document.hidden) flush();
    };
    document.addEventListener("visibilitychange", onHidden);
    addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  const count = (reading: Reading) => {
    const now = performance.now();
    const current = tally.current;
    const lapsed = current ? now - current.since > SAVE_EVERY_MS * 2 : false;
    if (!current || current.zoneId !== reading.zoneId || lapsed) {
      tally.current = {
        zoneId: reading.zoneId,
        since: now,
        count: 1,
        db: reading.dbLevel,
        speech: reading.speechEnergy,
      };
      return;
    }
    current.count += 1;
    current.db += reading.dbLevel;
    current.speech += reading.speechEnergy;
    if (now - current.since >= SAVE_EVERY_MS) flush();
  };

  const acoustics = useAcoustics((heard) => {
    if (!zoneId || heard.silent) return;
    if (performance.now() - emittedAt.current < EMIT_MS) return;
    emittedAt.current = performance.now();
    const reading = readingFrom(zoneId, heard);
    latest.current = reading;
    void send(reading).then(setRefused);
    count(reading);
  });

  useWakeLock(acoustics.status === "live");

  // A lost microphone stops by itself. The server dates an average when it arrives, so send it now.
  useEffect(() => {
    if (acoustics.status === "idle") flush();
  }, [acoustics.status, flush]);

  const start = async (nextZone: string, stays = true) => {
    flush();
    emittedAt.current = -Infinity;
    latest.current = null;
    setZoneId(nextZone);
    const started = await acoustics.start();
    if (started && stays) store(placeKey(code), nextZone, "sessionStorage");
    return started;
  };

  const stopEngine = acoustics.stop;
  const stop = useCallback(() => {
    flush();
    stopEngine();
    store(placeKey(code), null, "sessionStorage");
  }, [code, flush, stopEngine]);

  const cancel = () => {
    tally.current = null;
    stopEngine();
  };

  const finish = async () => {
    const reading = latest.current;
    tally.current = null;
    stopEngine();
    if (!reading || performance.now() - emittedAt.current > EMIT_MS * 2) return null;
    const { dbLevel, speechEnergy } = reading;
    const kept = await save({ zoneId: reading.zoneId, avgDb: dbLevel, speechEnergy });
    return kept ? reading : null;
  };

  return {
    ...acoustics,
    problem: acoustics.problem ?? (acoustics.status === "live" ? refused : null),
    zoneId: acoustics.status === "idle" ? null : zoneId,
    lastPlace: acoustics.status === "idle" ? lastPlace : null,
    saved,
    start,
    stop,
    finish,
    cancel,
    forgetPlace: () => store(placeKey(code), null, "sessionStorage"),
  };
}

export type Sensor = ReturnType<typeof useSensor>;
