"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clamp, type Snapshot } from "./classifier";
import { startEngine, type Engine } from "./engine";
import { readStored, store } from "./stored";

const TRIM_KEY = "tala-mic-trim";
const QUIET_ROOM_DB = 40;
export const TRIM_LIMIT = 40;

function explain(error: unknown) {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError")
    return "Microphone access is blocked. Allow it from the icon beside the page address, or in this device's privacy settings, then try again.";
  if (name === "NotFoundError")
    return "This device has no microphone. Plug one in, or open Tala on a phone.";
  if (name === "NotReadableError")
    return "Another app is using the microphone. Close it and try again.";
  if (name === "SecurityError")
    return "Browsers keep the microphone off on this address because it does not start with https. Open Tala over https and try again.";
  return "The microphone could not be started. Try again.";
}

const inLimits = (trim: number) => clamp(Math.round(trim), -TRIM_LIMIT, TRIM_LIMIT);

function storedTrim() {
  const value = readStored(TRIM_KEY);
  return value === null ? null : inLimits(Number(value) || 0);
}

export function useAcoustics(onSnapshot: (snapshot: Snapshot) => void) {
  const [status, setStatus] = useState<"idle" | "starting" | "live">("idle");
  const [engine, setEngine] = useState<Engine | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [trim, setTrimState] = useState<number | null>(null);
  const running = useRef<Engine | null>(null);
  const attempt = useRef(0);
  const listener = useRef(onSnapshot);

  useEffect(() => {
    listener.current = onSnapshot;
  });

  const stop = useCallback(() => {
    attempt.current += 1;
    running.current?.stop();
    running.current = null;
    setEngine(null);
    setSnapshot(null);
    setStatus("idle");
  }, []);

  const start = useCallback(async () => {
    stop();
    const id = attempt.current;
    const kept = storedTrim();
    setTrimState(kept);
    setProblem(null);
    setStatus("starting");
    try {
      const next = await startEngine(
        kept ?? 0,
        (heard) => {
          setSnapshot(heard);
          listener.current(heard);
        },
        () => {
          stop();
          setProblem("The microphone was disconnected. Reconnect it and start again.");
        }
      );
      if (id !== attempt.current) {
        next.stop();
        return false;
      }
      running.current = next;
      setEngine(next);
      setStatus("live");
      return true;
    } catch (error) {
      if (id !== attempt.current) return false;
      setStatus("idle");
      setProblem(explain(error));
      return false;
    }
  }, [stop]);

  useEffect(
    () => () => {
      attempt.current += 1;
      running.current?.stop();
      running.current = null;
    },
    []
  );

  const setTrim = (value: number) => {
    const next = inLimits(value);
    if (running.current) running.current.signal.trim = next;
    store(TRIM_KEY, String(next));
    // A second tap can come before the next snapshot, and must not correct for the old value again.
    const by = next - (trim ?? 0);
    setSnapshot((heard) => heard && { ...heard, backgroundDb: heard.backgroundDb + by });
    setTrimState(next);
  };

  return {
    status,
    engine,
    snapshot,
    silent: snapshot?.silent ?? false,
    problem,
    trim,
    start,
    stop,
    setTrim,
    setQuiet: () => snapshot && setTrim((trim ?? 0) + QUIET_ROOM_DB - snapshot.backgroundDb),
  };
}

export type Acoustics = ReturnType<typeof useAcoustics>;
