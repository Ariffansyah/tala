"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { countdown } from "@/lib/clock";
import { earlierReadings } from "@/lib/history";
import { findZone, sizeOf, type Plan, type Zone } from "@/lib/plan";
import type { Reading } from "@/lib/readings";
import { entrance, middle, walkingOrder } from "@/lib/route";
import { useHistory } from "@/lib/useHistory";
import { useNow } from "@/lib/useNow";
import { useRoom } from "@/lib/useRoom";
import { useSensor } from "@/lib/useSensor";
import { Digits } from "./Digits";
import { FloorPlan } from "./FloorPlan";
import { Lead } from "./Lead";
import { planShape } from "./PlanSheet";
import { RouteLine } from "./RouteLine";
import { BackLink, Page } from "./Shell";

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
  const [tried, setTried] = useState<string | null>(null);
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
      // The readings of this phone stay for a few seconds after it stops.
      (!readings[zone.id] || zone.id === tried)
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

  const measure = async (zone: Zone) => {
    setFailed(null);
    setEndsAt(null);
    setTried(zone.id);
    setAimed(zone.id);
    if (await sensor.start(zone.id, false)) setEndsAt(Date.now() + MEASURE_MS);
  };

  const finish = async () => {
    setEndsAt(null);
    const reading = await sensor.finish();
    if (!reading) return setFailed(findZone(plan, tried)?.name ?? null);
    setMeasured((all) => ({ ...all, [reading.zoneId]: reading }));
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
        title: endsAt === null ? "One moment." : countdown(Math.min(MEASURE_MS, endsAt - now)),
        detail: `Measuring ${measuring.name}. ${
          sensor.status === "starting"
            ? "If the browser asks for the microphone, choose Allow."
            : "Hold the phone still and stay quiet yourself."
        }`,
      }
    : next
      ? {
          title: count === 0 ? `Start at ${next.name}.` : `Walk to ${next.name}.`,
          detail:
            "Stand in the middle, then measure for 15 seconds. The dashed line shows the way.",
        }
      : count > 0
        ? {
            title: `${zonesText} measured.`,
            detail: "The readings stay on the map for 30 minutes, marked with their age.",
          }
        : {
            title: "Every zone has a phone.",
            detail: "No walk needed. The map updates by itself while those phones listen.",
          };

  return (
    <Page back={<BackLink href={`/room/${code}`} to="Map" />} code={code}>
      <div className="walk-grid" style={planShape(sizeOf(plan))}>
        <div className="self-start">
          {/* The seconds count down on screen, and a screen reader would read out each one. */}
          <div aria-live={measuring ? "off" : "polite"}>
            {measuring ? (
              <>
                <h1 className="title text-8xl leading-[0.95]">
                  <Digits>{say.title}</Digits>
                </h1>
                <p className="mt-3 max-w-prose text-lg" role="status">
                  {say.detail}
                </p>
              </>
            ) : (
              <Lead as="h1" title={say.title}>
                {say.detail}
              </Lead>
            )}
          </div>
          {(sensor.problem || failed) && (
            <p role="alert" className="note mood-murmur mt-3 max-w-prose">
              {sensor.problem ??
                `${failed} was not saved. Check that the microphone is not muted, then measure it again.`}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {measuring ? (
              <button type="button" className="btn btn-big" onClick={cancel}>
                Stop measuring
              </button>
            ) : next ? (
              <>
                <button
                  type="button"
                  className="btn btn-big btn-primary"
                  onClick={() => void measure(next)}
                >
                  Measure here
                </button>
                <button
                  type="button"
                  className="btn btn-big"
                  onClick={() => setSkipped([...skipped, next.id])}
                >
                  Skip this zone
                </button>
              </>
            ) : (
              <>
                <Link href={`/room/${code}`} className="btn btn-big btn-primary">
                  Open the map
                </Link>
                {count + skipped.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-big"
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
          {count + ahead.length > 0 && (
            <p className="mt-4 text-sm text-muted">
              {zonesText} measured, {ahead.length} to go. Zones with their own phone are left out.
            </p>
          )}
        </div>
        <div className="plan-fit w-full">
          <FloorPlan
            plan={plan}
            readings={readings}
            earlier={earlier}
            now={now}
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
    </Page>
  );
}
