"use client";

import { useEffect, useState } from "react";
import { MINUTE_MS } from "./clock";
import type { History } from "./history";
import { SAMPLE_CODE } from "./readings";
import { sampleHistory } from "./sampleRoom";

async function fetchHistory(code: string, signal: AbortSignal): Promise<History> {
  if (code === SAMPLE_CODE) return sampleHistory(Date.now());
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const url = `/api/rooms/${code}/history?tz=${encodeURIComponent(timeZone)}`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export function useHistory(code: string, saved: number) {
  const [history, setHistory] = useState<History | null>(null);
  const [failed, setFailed] = useState(false);
  const [checkedAt, setCheckedAt] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    const load = async () => {
      const startedAt = Date.now();
      try {
        const next = await fetchHistory(code, request.signal);
        if (request.signal.aborted) return;
        setHistory(next);
        setFailed(false);
      } catch {
        if (request.signal.aborted) return;
        setFailed(true);
      }
      setCheckedAt(startedAt);
    };
    void load();
    const timer = setInterval(load, MINUTE_MS);
    return () => {
      request.abort();
      clearInterval(timer);
    };
  }, [code, saved, attempt]);

  return { history, failed, checkedAt, retry: () => setAttempt((count) => count + 1) };
}
