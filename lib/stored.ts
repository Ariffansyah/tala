import { useSyncExternalStore } from "react";

const CHANGED = "tala-stored";

export function store(key: string, value: string | null, area: Storage = localStorage) {
  if (value === null) area.removeItem(key);
  else area.setItem(key, value);
  dispatchEvent(new Event(CHANGED));
}

const subscribe = (notify: () => void) => {
  addEventListener(CHANGED, notify);
  addEventListener("storage", notify);
  return () => {
    removeEventListener(CHANGED, notify);
    removeEventListener("storage", notify);
  };
};

export const useStored = (key: string, area: "localStorage" | "sessionStorage" = "localStorage") =>
  useSyncExternalStore(
    subscribe,
    () => window[area].getItem(key),
    () => null
  );
