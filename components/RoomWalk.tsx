"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { countdown } from "@/lib/clock";
import { earlierReadings } from "@/lib/history";
import { findZone, sizeOf, type Plan, type Zone } from "@/lib/plan";
import type { Reading } from "@/lib/readings";
import { entrance, middle, walkingOrder } from "@/lib/route";
import { heardLevel } from "@/lib/terrain";
import { useHistory } from "@/lib/useHistory";
import { useNow } from "@/lib/useNow";
import { useRoom } from "@/lib/useRoom";
import { useSensor } from "@/lib/useSensor";
import { FloorPlan } from "./FloorPlan";
import { planShape } from "./PlanSheet";
import { RouteLine } from "./RouteLine";
import { SiteFooter, SiteHeader } from "./Shell";

const MEASURE_MS = 15_000;

type Measured = Record<string, Reading>;

export function RoomWalk({ code, plan: serverPlan }: { code: string; plan: Plan }) {
  const room = useRoom(code, serverPlan);
  const sensor = useSensor(code, room.send);
  const { history } = useHistory(code, sensor.saved);
  const now = useNow(1000);
  const [measured, setMeasured] = useState<Measured>({});
  const [skipped, setSkipped] = useState<string[]>([]);
  const [aimed, setAimed] = useState<string | null>(null);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const { plan, readings } = room;
  const measuring = findZone(plan, sensor.zoneId);
  const walked = Object.keys(measured).flatMap((id) => findZone(plan, id) ?? []);
  const last = walked.at(-1);
  const open = plan.zones.filter(
    (zone) =>
      !measured[zone.id] &&
      !skipped.includes(zone.id) &&
      (!readings[zone.id] || zone.id === measuring?.id)
  );
  const first = measuring ?? open.find((zone) => zone.id === aimed);
  const rest = open.filter((zone) => zone.id !== first?.id);
  const from = first ? middle(first) : last ? middle(last) : entrance(plan);
  const ahead = [...(first ? [first] : []), ...walkingOrder(rest, from)];
  const next: Zone | undefined = ahead[0];
  const earlier = {
    ...earlierReadings(plan, readings, history?.recent ?? [], now),
    ...measured,
  };

  const signal = sensor.engine?.signal;
  const measuringId = sensor.zoneId;
  const signalOf = useCallback(
    (id: string) => (id === measuringId ? signal : undefined),
    [measuringId, signal]
  );
  const levelOf = useCallback(
    (id: string) =>
      heardLevel(signalOf(id)?.latest?.speechEnergy ?? readings[id]?.speechEnergy),
    [signalOf, readings]
  );

  const measure = async (zone: Zone) => {
    setFailed(null);
    if (await sensor.start(zone.id, false)) setEndsAt(Date.now() + MEASURE_MS);
  };

  const finish = async () => {
    setEndsAt(null);
    const reading = await sensor.finish();
    if (reading) setMeasured((all) => ({ ...all, [reading.zoneId]: reading }));
    else setFailed(measuring?.name ?? null);
    setAimed(null);
  };
  const latestFinish = useRef(finish);
  useEffect(() => {
    latestFinish.current = finish;
  });
  useEffect(() => {
    if (endsAt === null) return;
    const timer = setTimeout(() => void latestFinish.current(), endsAt - Date.now());
    return () => clearTimeout(timer);
  }, [endsAt]);

  const cancel = () => {
    setEndsAt(null);
    sensor.cancel();
  };

  const count = walked.length;
  const zonesText = `${count} ${count === 1 ? "zone" : "zones"}`;
  const say = measuring
    ? {
        lead: `Measuring ${measuring.name}`,
        title: endsAt === null ? "One moment." : countdown(Math.min(MEASURE_MS, endsAt - now)),
        detail:
          sensor.status === "starting"
            ? "Waiting for the microphone. If the browser asks, choose Allow."
            : "Hold the phone still and stay quiet yourself.",
      }
    : next
      ? {
          lead: count === 0 ? "Start at" : "Now walk to",
          title: next.name,
          detail:
            "Stand in the middle of the zone, then measure for 15 seconds. The dashed line shows the way.",
        }
      : count > 0
        ? {
            lead: "The map is fresh.",
            title: `${zonesText} measured.`,
            detail: "The readings stay on the map for 30 minutes, marked with their age.",
          }
        : {
            lead: "No walk needed.",
            title: "Every zone has a phone.",
            detail: "The map updates by itself while those phones listen.",
          };

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader>
        <p className="min-w-0 py-2 text-sm wrap-anywhere">{code}</p>
        <nav aria-label="Room" className="ml-auto text-sm sm:ml-4">
          <Link href={`/room/${code}`} className="link inline-flex min-h-11 items-center">
            Back to the map
          </Link>
        </nav>
      </SiteHeader>
      <main className="px-4 pt-6 pb-16 sm:px-8 sm:pt-8">
        <div className="walk-grid" style={planShape(sizeOf(plan))}>
          <div className="brand self-start rounded-lg p-4 sm:p-6">
            <h1
              aria-live="polite"
              className="text-3xl leading-[1.02] title sm:text-5xl"
            >
              <span className="block text-muted">{say.lead}</span>
              <span className={measuring ? "tabular-nums" : ""}>{say.title}</span>
            </h1>
            <p className="mt-3 max-w-prose text-lg text-muted">{say.detail}</p>
            {(sensor.problem || failed) && (
              <p role="alert" className="mt-3 max-w-prose font-medium">
                {sensor.problem ??
                  `${failed} was not saved. Check that the microphone is not muted, then measure it again.`}
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {measuring ? (
                <button type="button" className="btn" onClick={cancel}>
                  Stop measuring
                </button>
              ) : next ? (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void measure(next)}
                  >
                    Measure here
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setSkipped([...skipped, next.id])}
                  >
                    Skip this zone
                  </button>
                </>
              ) : (
                <>
                  <Link href={`/room/${code}`} className="btn btn-primary">
                    Open the map
                  </Link>
                  {count + skipped.length > 0 && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setMeasured({});
                        setSkipped([]);
                      }}
                    >
                      Walk it again
                    </button>
                  )}
                </>
              )}
            </div>
            <p className="mt-4 text-sm text-muted">
              {zonesText} measured, {ahead.length} to go. Zones with their own phone are left out.
            </p>
          </div>
          <div className="plan-fit w-full">
            <FloorPlan
              plan={plan}
              readings={readings}
              earlier={earlier}
              now={now}
              levelOf={levelOf}
              signalOf={signalOf}
              selected={next?.id ?? null}
              onSelect={(id) => {
                if (measuring) return;
                setAimed(id);
                setSkipped(skipped.filter((other) => other !== id));
                setMeasured((all) =>
                  Object.fromEntries(Object.entries(all).filter(([zoneId]) => zoneId !== id))
                );
              }}
            >
              <RouteLine plan={plan} walked={walked} ahead={ahead} />
            </FloorPlan>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
