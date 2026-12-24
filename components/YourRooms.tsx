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
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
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
  const known = new Map(rooms.map((room) => [room.code, room]));
  const ordered = codes.toSorted((a, b) => {
    const [first, second] = [loudness(known.get(a)), loudness(known.get(b))];
    return first === second ? 0 : first - second;
  });

  return (
    <section aria-labelledby="rooms-title" className="mb-4 border-b border-line pb-3">
      <h2 id="rooms-title" className="font-medium">
        Your rooms
      </h2>
      <ul className="mt-1 overflow-y-auto min-[75rem]:max-h-28">
        {ordered.map((code) => {
          const spot = known.get(code)?.spot;
          return (
            <li key={code} className="flex items-center gap-2">
              <Link
                href={`/room/${code}`}
                className="group flex min-h-11 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 text-sm"
              >
                <span className="truncate font-mono group-hover:underline">{code}</span>
                {spot ? (
                  <span className="flex min-w-0 items-center gap-1.5">
                    <StateMark state={spot.state} />
                    <span className="truncate">{spot.name}</span>
                    <span className="font-mono tabular-nums">{spot.dbLevel}</span>
                    <span className="sr-only">decibels, {spot.state}, its quietest zone</span>
                  </span>
                ) : (
                  <span className="text-muted">No recent readings</span>
                )}
              </Link>
              <button
                type="button"
                className="-mr-3 grid size-11 shrink-0 place-items-center text-muted hover:text-ink"
                aria-label={`Remove ${code} from this list`}
                onClick={() => forgetRoom(code)}
              >
                <svg viewBox="0 0 12 12" className="size-3 fill-none stroke-current stroke-[1.5]" aria-hidden="true">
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
