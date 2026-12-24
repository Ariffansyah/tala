"use client";

import { useEffect, useState } from "react";
import { NUDGE_SHOWN_MS } from "./readings";

export function useNudgeNotice(nudges: number) {
  const [seen, setSeen] = useState(nudges);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  useEffect(() => {
    if (nudges === seen) return;
    const start = requestAnimationFrame((now) => setStartedAt(now));
    const end = setTimeout(() => {
      setSeen(nudges);
      setStartedAt(null);
    }, NUDGE_SHOWN_MS);
    return () => {
      cancelAnimationFrame(start);
      clearTimeout(end);
    };
  }, [nudges, seen]);

  return { nudged: nudges !== seen, nudgedAt: startedAt };
}
