"use client";

import { useEffect, useState } from "react";
import { MINUTE_MS } from "./clock";
import type { History } from "./history";

export function useHistory(code: string, saved: number) {
  const [history, setHistory] = useState<History | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    const load = async () => {
      try {
        const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
        const response = await fetch(
          `/api/rooms/${code}/history?tz=${encodeURIComponent(timeZone)}`,
          { signal: request.signal }
        );
        if (!response.ok) throw new Error(String(response.status));
        const body: History = await response.json();
        setHistory(body);
        setFailed(false);
      } catch {
        if (!request.signal.aborted) setFailed(true);
      }
    };
    void load();
    const timer = setInterval(load, MINUTE_MS);
    return () => {
      request.abort();
      clearInterval(timer);
    };
  }, [code, saved, attempt]);

  return { history, failed, retry: () => setAttempt((count) => count + 1) };
}
