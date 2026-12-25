import { useMemo } from "react";
import { isRoomCode } from "./readings";
import { readStored, store, useStored } from "./stored";

const KEY = "tala-rooms";
export const MAX_ROOMS = 6;

function parse(value: string | null): string[] {
  try {
    const list: unknown = JSON.parse(value ?? "[]");
    return Array.isArray(list) ? list.filter(isRoomCode).slice(0, MAX_ROOMS) : [];
  } catch {
    return [];
  }
}

const without = (code: string) =>
  parse(readStored(KEY)).filter((visited) => visited !== code);

export const rememberRoom = (code: string) =>
  store(KEY, JSON.stringify([code, ...without(code)].slice(0, MAX_ROOMS)));

export const forgetRoom = (code: string) => store(KEY, JSON.stringify(without(code)));

export function useVisitedRooms() {
  const stored = useStored(KEY);
  return useMemo(() => parse(stored), [stored]);
}
