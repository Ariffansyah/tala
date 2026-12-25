import { useSyncExternalStore } from "react";

const CHANGED = "tala-stored";

type Area = "localStorage" | "sessionStorage";

// Any use of storage throws when the browser blocks site data. Then these last until the page closes.
const memory = new Map<string, string>();

export function readStored(key: string, area: Area = "localStorage") {
  try {
    return window[area].getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

export function store(key: string, value: string | null, area: Area = "localStorage") {
  try {
    if (value === null) window[area].removeItem(key);
    else window[area].setItem(key, value);
  } catch {
    if (value === null) memory.delete(key);
    else memory.set(key, value);
  }
  dispatchEvent(new Event(CHANGED));
}

export function storedUnder(prefix: string) {
  let keys: string[];
  try {
    keys = Object.keys(localStorage);
  } catch {
    keys = [...memory.keys()];
  }
  return keys.filter((key) => key.startsWith(prefix)).toSorted();
}

export const eraseStored = (prefix: string) =>
  storedUnder(prefix).forEach((key) => store(key, null));

const subscribe = (notify: () => void) => {
  addEventListener(CHANGED, notify);
  addEventListener("storage", notify);
  return () => {
    removeEventListener(CHANGED, notify);
    removeEventListener("storage", notify);
  };
};

export const useStored = (key: string, area?: Area) =>
  useSyncExternalStore(
    subscribe,
    () => readStored(key, area),
    () => null
  );

/** Everything whose key starts with `prefix`, as one JSON object. */
export const useStoredUnder = (prefix: string) =>
  useSyncExternalStore(
    subscribe,
    () =>
      JSON.stringify(
        Object.fromEntries(storedUnder(prefix).map((key) => [key, readStored(key)]))
      ),
    () => "{}"
  );
