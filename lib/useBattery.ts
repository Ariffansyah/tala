"use client";

import { useEffect, useState } from "react";

type Battery = EventTarget & { level: number; charging: boolean };

const LOW = 0.2;

export function useLowBattery() {
  const [low, setLow] = useState<number | null>(null);

  useEffect(() => {
    const read = (navigator as { getBattery?: () => Promise<Battery> }).getBattery;
    if (!read) return;
    const stop = new AbortController();
    void read
      .call(navigator)
      .then((battery) => {
        const check = () =>
          setLow(battery.level <= LOW && !battery.charging ? Math.round(battery.level * 100) : null);
        if (stop.signal.aborted) return;
        check();
        for (const event of ["levelchange", "chargingchange"])
          battery.addEventListener(event, check, { signal: stop.signal });
      })
      .catch(() => {});
    return () => stop.abort();
  }, []);

  return low;
}
