"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { earlierReadings } from "@/lib/history";
import type { Connection } from "@/lib/link";
import { claimFromAddress, useOwner } from "@/lib/owner";
import { findZone, sizeOf, type Plan } from "@/lib/plan";
import { bestSpot, liveCount, loudestLevel, type Intent } from "@/lib/readings";
import { periodText, rulesNow } from "@/lib/rules";
import { heardLevel } from "@/lib/terrain";
import { useHistory } from "@/lib/useHistory";
import { useNow } from "@/lib/useNow";
import { usePhoneOrigin } from "@/lib/useOrigin";
import { CALM_MINUTES, useQuietAlert } from "@/lib/useQuietAlert";
import { useRoom } from "@/lib/useRoom";
import { useSensor } from "@/lib/useSensor";
import { useSession } from "@/lib/useSession";
import { rememberRoom } from "@/lib/visited";
import { Answer } from "./Answer";
import { FloorPlan } from "./FloorPlan";
import { FocusMask } from "./FocusMask";
import { planShape } from "./PlanSheet";
import { QrCode } from "./QrCode";
import { QuietHours } from "./QuietHours";
import { RoomScreen } from "./RoomScreen";
import { Seat } from "./Seat";
import { Share } from "./Share";
import { SiteFooter, SiteHeader } from "./Shell";
import { StateMark } from "./StateMark";
import { TableSign } from "./TableSign";
import { ZonePanel } from "./ZonePanel";

const CONNECTION: Record<Connection, string> = {
  connecting: "Connecting",
  live: "Live",
  offline: "Reconnecting",
};

const INTENTS: Record<Intent, string> = { focus: "Quiet seat", talk: "Place to talk" };

type Props = { code: string; plan: Plan; zone?: string };

export function RoomWorkspace({ code, plan: serverPlan, zone: linkedZone }: Props) {
  const link = useRoom(code, serverPlan);
  const sensor = useSensor(code, link.send);
  const { history, failed, retry } = useHistory(code, sensor.saved);
  const owner = useOwner(code);
  const now = useNow(10_000);
  const origin = usePhoneOrigin();
  const [intent, setIntent] = useState<Intent>("focus");
  const [picked, setPicked] = useState<string | null>(linkedZone ?? null);
  const [seat, setSeat] = useState<string | null>(null);
  const [heldBest, setHeldBest] = useState<string>();
  const [signShown, setSignShown] = useState(false);
  const timer = useSession(code);

  const { plan, period } = useMemo(() => rulesNow(link.plan, now), [link.plan, now]);
  const room = { ...link, plan, period };
  const { readings } = room;
  const earlier = useMemo(
    () => earlierReadings(plan, readings, history?.recent ?? [], now),
    [plan, readings, history, now]
  );
  const alert = useQuietAlert(plan, readings);
  const best = bestSpot(plan, readings, intent, heldBest, earlier);
  if (best?.id !== heldBest) setHeldBest(best?.id);

  useEffect(() => {
    void claimFromAddress(code);
    rememberRoom(code);
  }, [code]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPicked(null);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const sensorId = sensor.zoneId;
  const sensorSignal = sensor.engine?.signal;
  const signalOf = useCallback(
    (id: string) => (id === sensorId ? sensorSignal : undefined),
    [sensorId, sensorSignal]
  );
  const levelOf = useCallback(
    (id: string) =>
      heardLevel(signalOf(id)?.latest?.speechEnergy ?? readings[id]?.speechEnergy),
    [signalOf, readings]
  );

  const chosen = findZone(plan, picked);
  const shown = chosen ?? best ?? plan.zones[0];
  const sensorZone = findZone(plan, sensorId);
  const zoneRemoved = sensorId !== null && !sensorZone;
  const stopSensor = sensor.stop;
  useEffect(() => {
    if (zoneRemoved) stopSensor();
  }, [zoneRemoved, stopSensor]);

  const sitAt = (zoneId: string | null) => {
    setSeat(zoneId);
    room.sit(zoneId);
  };

  const known = { ...earlier, ...readings };
  const unheard = room.settled && liveCount(plan, known) === 0;
  const masked = findZone(plan, seat) ?? sensorZone;
  const speech = masked ? (readings[masked.id]?.speechEnergy ?? 0) : loudestLevel(readings);
  const levels = plan.zones.flatMap((zone) => readings[zone.id]?.dbLevel ?? []);
  const averageDb = levels.length
    ? levels.reduce((sum, db) => sum + db, 0) / levels.length
    : null;

  const listeningElsewhere = sensorZone && chosen?.id !== sensorZone.id;
  const lastPlace = findZone(plan, sensor.lastPlace);
  const hasNotice = Boolean(alert.calmZone || listeningElsewhere || lastPlace);
  const seatZone = findZone(plan, seat) ?? findZone(plan, timer.session?.zoneId ?? null);

  const notesFor = (zoneId: string) =>
    [
      zoneId === seat && "Your seat",
      zoneId === sensorId && "This device",
      zoneId === alert.watched && "Waiting for quiet",
    ].filter((note) => note !== false);

  return (
    <div className={`flex min-h-dvh flex-col ${hasNotice ? "pb-20" : ""}`}>
      <SiteHeader>
        <p className="min-w-0 py-2 font-mono text-sm wrap-anywhere">{code}</p>
        <p className="hidden text-sm text-muted md:block" role="status">
          {CONNECTION[room.connection]}
        </p>
        <nav aria-label="Room" className="ml-auto flex shrink-0 gap-5 text-sm sm:ml-4">
          {owner && (
            <Link href={`/room/${code}/desk`} className="link inline-flex min-h-11 items-center">
              Front desk
            </Link>
          )}
          <a
            href={`/room/${code}/kiosk`}
            target="_blank"
            rel="noreferrer"
            className="link inline-flex min-h-11 items-center"
          >
            Room screen
          </a>
        </nav>
      </SiteHeader>
      {room.connection === "offline" && (
        <p role="alert" className="border-b border-line px-4 py-2.5 text-sm font-medium sm:px-8">
          The live connection dropped. Reconnecting, so the map may be out of date.
        </p>
      )}
      {(period || plan.notice) && (
        <div
          role="status"
          className="flex flex-wrap gap-x-6 gap-y-1 border-b border-line bg-surface px-4 py-2.5 text-sm sm:px-8"
        >
          {period && <p className="font-medium">{periodText(period)}</p>}
          {plan.notice && <p>{plan.notice}</p>}
        </div>
      )}

      <main className="px-4 pt-6 pb-20 sm:px-8 sm:pt-8">
        <div className="room-grid" style={planShape(sizeOf(plan))}>
          <div className="plan-fit">
            <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-5">
              <Answer
                plan={plan}
                readings={readings}
                earlier={earlier}
                settled={room.settled}
                intent={intent}
                best={best}
                seat={seat}
                history={history}
                now={now}
              />
              {unheard && origin && (
                <div className="hidden items-end gap-4 sm:flex">
                  <p className="max-w-[18ch] text-right text-sm text-muted">
                    Scan with a spare phone to add it to the room
                  </p>
                  <QrCode
                    text={`${origin}/room/${code}`}
                    label={`QR code for the room ${code}`}
                    className="size-28"
                  />
                </div>
              )}
              {!unheard && (
                <fieldset>
                  <legend className="mb-2 text-sm text-muted">I need a</legend>
                  <div className="segments">
                    {(Object.keys(INTENTS) as Intent[]).map((option) => (
                      <label key={option}>
                        <input
                          type="radio"
                          name="intent"
                          className="sr-only"
                          checked={intent === option}
                          onChange={() => setIntent(option)}
                        />
                        {INTENTS[option]}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
            </div>
            <div className="mt-6">
              <FloorPlan
                plan={plan}
                readings={readings}
                earlier={earlier}
                now={now}
                seats={room.seats}
                levelOf={levelOf}
                signalOf={signalOf}
                selected={picked}
                best={best && known[best.id] ? best.id : undefined}
                notesFor={notesFor}
                onSelect={(id) => setPicked(id === picked ? null : id)}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
              {(["Quiet", "Murmur", "Loud"] as const).map((state) => (
                <span key={state} className="flex items-center gap-2">
                  <StateMark state={state} /> {state}
                </span>
              ))}
              <span>
                {liveCount(plan, readings)} of {plan.zones.length} zones listening. Decibels are
                approximate.
              </span>
            </div>
          </div>

          <div className="room-side">
            <div
              role="region"
              aria-label="Zone details"
              className={`zone-sheet ${chosen ? "" : "max-sm:hidden"}`}
            >
              <ZonePanel
                code={code}
                zone={shown}
                room={room}
                sensor={sensor}
                earlier={earlier[shown.id]}
                history={history}
                now={now}
                seated={seat === shown.id}
                alert={alert}
                onSit={(sitting) => sitAt(sitting ? shown.id : null)}
                onShowSign={() => setSignShown(true)}
                onClose={() => setPicked(null)}
              />
            </div>
            {seatZone && (
              <Seat
                zone={seatZone}
                seated={seat === seatZone.id}
                timer={timer}
                history={history}
                onLeave={() => sitAt(null)}
              />
            )}
            <RoomScreen code={code} room={room} />
            <FocusMask
              speech={speech}
              follows={masked?.name ?? "the room"}
              listening={sensorId !== null}
            />
          </div>

          <div className="room-hours grid content-start gap-14">
            <QuietHours
              plan={plan}
              history={history}
              failed={failed}
              onRetry={retry}
              now={now}
              liveDb={averageDb}
            />
            <Share code={code} />
          </div>
        </div>
      </main>
      <SiteFooter />

      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-30 grid justify-items-start gap-2 text-sm font-medium *:pointer-events-auto *:flex *:items-center *:gap-3 *:rounded-lg *:border *:border-edge *:bg-paper *:p-1.5 *:pl-4 sm:inset-x-8">
        {alert.calmZone && (
          <div role="alert">
            {alert.calmZone.name} has been quiet for {CALM_MINUTES} minutes
            <button
              type="button"
              className="btn"
              onClick={() => {
                setPicked(alert.calmZone?.id ?? null);
                alert.dismiss();
              }}
            >
              Show it
            </button>
          </div>
        )}
        {listeningElsewhere && (
          <div role="status">
            This device is listening at {sensorZone.name}
            <button type="button" className="btn" onClick={sensor.stop}>
              Stop
            </button>
          </div>
        )}
        {lastPlace && (
          <div role="status">
            This device was listening at {lastPlace.name}
            <button type="button" className="btn" onClick={() => void sensor.start(lastPlace.id)}>
              Listen again
            </button>
            <button type="button" className="btn" onClick={sensor.forgetPlace}>
              No
            </button>
          </div>
        )}
      </div>
      {signShown && sensorZone && (
        <TableSign
          zone={sensorZone}
          period={period}
          sensor={sensor}
          nudges={room.nudges + (room.asks[sensorZone.id] ?? 0)}
          onClose={() => setSignShown(false)}
        />
      )}
    </div>
  );
}
