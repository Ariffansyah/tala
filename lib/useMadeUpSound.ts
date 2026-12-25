"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Snapshot } from "./classifier";
import { madeUpFrame, type Noise } from "./madeUpSound";
import { Signal, TRACE_MS } from "./signal";

const FRAME_MS = 50;
const SHOW_EVERY = 5;
const FIRST_BOTTLE_MS = 9000;

/** An invented room that runs through the real classifier, for people without a microphone. */
export function useMadeUpSound(on: boolean) {
  const [signal] = useState(() => new Signal());
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const played = useRef<{ noise: Noise; at: number } | null>(null);

  useEffect(() => {
    if (!on) return;
    const opened = performance.now();
    // The chart opens with its last 20 seconds drawn, one dropped bottle included.
    if (!signal.latest)
      for (let t = opened - TRACE_MS; t < opened; t += FRAME_MS)
        signal.push(madeUpFrame(t, "bottle", t - (opened - FIRST_BOTTLE_MS)));
    let count = 0;
    const timer = setInterval(() => {
      const now = performance.now();
      const { noise = null, at = 0 } = played.current ?? {};
      const heard = signal.push(madeUpFrame(now, noise, now - at));
      count += 1;
      if (heard && count % SHOW_EVERY === 0) setSnapshot(heard);
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, [on, signal]);

  const play = useCallback((noise: Noise) => {
    played.current = { noise, at: performance.now() };
  }, []);

  return { signal, snapshot, play };
}
