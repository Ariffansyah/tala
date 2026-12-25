import { useSyncExternalStore } from "react";

const CHANGED = "tala-stored";

export function store(key: string, value: string | null, area: Storage = localStorage) {
  if (value === null) area.removeItem(key);
  else area.setItem(key, value);
  dispatchEvent(new Event(CHANGED));
}

const under = (prefix: string) =>
  Object.keys(localStorage)
    .filter((key) => key.startsWith(prefix))
    .toSorted();

export function eraseStored(prefix: string) {
  for (const key of under(prefix)) localStorage.removeItem(key);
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

/** Everything whose key starts with `prefix`, as one JSON object. */
export const useStoredUnder = (prefix: string) =>
  useSyncExternalStore(
    subscribe,
    () =>
      JSON.stringify(
        Object.fromEntries(under(prefix).map((key) => [key, localStorage.getItem(key)]))
      ),
    () => "{}"
  );
