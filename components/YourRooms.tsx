"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MINUTE_MS } from "@/lib/clock";
import { RANK, type RoomSummary } from "@/lib/readings";
import { forgetRoom, useVisitedRooms } from "@/lib/visited";
import { StateMark } from "./StateMark";

const loudness = (room: RoomSummary | undefined) =>
  room?.spot ? RANK[room.spot.state] * 200 + room.spot.dbLevel : Infinity;

export function YourRooms() {
  const codes = useVisitedRooms();
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  const asked = codes.join(",");

  useEffect(() => {
    if (!asked) return;
    const request = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(`/api/rooms?codes=${asked}`, { signal: request.signal });
        if (!response.ok) return;
        const body: { rooms: RoomSummary[] } = await response.json();
        setRooms(body.rooms);
      } catch {
        return;
      }
    };
    void load();
    const timer = setInterval(load, MINUTE_MS);
    return () => {
      request.abort();
      clearInterval(timer);
    };
  }, [asked]);

  if (codes.length === 0) return null;
  const known = new Map((rooms ?? []).map((room) => [room.code, room]));
  const ordered = codes.toSorted((a, b) => {
    const [first, second] = [loudness(known.get(a)), loudness(known.get(b))];
    return first === second ? 0 : first - second;
  });

  return (
    <section aria-labelledby="rooms-title" className="mb-5">
      <h2 id="rooms-title" className="text-sm font-bold">
        Your rooms
      </h2>
      <ul className="mt-1.5 grid max-h-44 gap-1.5 overflow-y-auto">
        {ordered.map((code) => {
          const spot = known.get(code)?.spot;
          return (
            <li key={code} className="flex items-center rounded-md bg-surface">
              <Link
                href={`/room/${code}`}
                className="group flex min-h-13 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 rounded-md px-4 py-1.5"
              >
                <span className="truncate font-bold group-hover:underline">{code}</span>
                {spot ? (
                  <span className="flex min-w-0 items-center gap-1.5 text-sm">
                    <StateMark state={spot.state} />
                    <span className="truncate">{spot.name}</span>
                    <span className="tabular-nums">{spot.dbLevel}</span>
                    <span className="sr-only">decibels, {spot.state}, its quietest spot</span>
                  </span>
                ) : (
                  rooms && <span className="text-sm text-muted">No recent readings</span>
                )}
              </Link>
              <button
                type="button"
                className="grid size-11 shrink-0 place-items-center rounded-md text-muted hover:text-ink active:bg-soft"
                aria-label={`Remove ${code} from this list`}
                onClick={() => forgetRoom(code)}
              >
                <svg
                  viewBox="0 0 12 12"
                  className="size-3 fill-none stroke-current stroke-2"
                  aria-hidden="true"
                >
                  <path d="M2 2l8 8M10 2l-8 8" />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
