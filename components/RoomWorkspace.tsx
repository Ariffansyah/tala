"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BEST, SEAT, type Step } from "@/lib/ask";
import { hourLabel, minutesText } from "@/lib/clock";
import { dayName, earlierReadings, visitsOn } from "@/lib/history";
import type { Connection } from "@/lib/link";
import { MASK_SOUND } from "@/lib/mask";
import { claimFromAddress, useOwner } from "@/lib/owner";
import { findZone, SEATING_LABEL, sizeOf, type Plan, type Seating, type Zone } from "@/lib/plan";
import { bestSpot, liveCount, loudestLevel, RANK, rankZones, type Intent } from "@/lib/readings";
import { periodText, rulesNow } from "@/lib/rules";
import { heardLevel } from "@/lib/terrain";
import { useHistory } from "@/lib/useHistory";
import { useMask } from "@/lib/useMask";
import { useNow } from "@/lib/useNow";
import { usePhoneOrigin } from "@/lib/useOrigin";
import { CALM_MINUTES, useQuietAlert } from "@/lib/useQuietAlert";
import { useRoom } from "@/lib/useRoom";
import { useSensor } from "@/lib/useSensor";
import { useSession } from "@/lib/useSession";
import { useStudyLog } from "@/lib/useStudyLog";
import { rememberRoom } from "@/lib/visited";
import { Answer } from "./Answer";
import { Ask, type Done } from "./Ask";
import { Choice } from "./Choice";
import { FloorKey } from "./FloorKey";
import { FloorPlan, minutesSince } from "./FloorPlan";
import { FocusMask } from "./FocusMask";
import { isUpright, planShape } from "./PlanSheet";
import { QrCode } from "./QrCode";
import { QuietHours } from "./QuietHours";
import { RoomScreen } from "./RoomScreen";
import { Seat } from "./Seat";
import { Segments } from "./Segments";
import { Share } from "./Share";
import { Sheet } from "./Sheet";
import { SiteFooter, SiteHeader } from "./Shell";
import { SitDown } from "./SitDown";
import { StateMark } from "./StateMark";
import { StudyLog } from "./StudyLog";
import { StudyView } from "./StudyView";
import { TableSign } from "./TableSign";
import { VisitPlanner } from "./VisitPlanner";
import { ZoneList } from "./ZoneList";
import { askForQuiet, ZonePanel } from "./ZonePanel";

const CONNECTION: Record<Connection, string> = {
  connecting: "Connecting",
  live: "Live",
  offline: "Reconnecting",
};

const INTENTS = [
  ["focus", "Quiet seat"],
  ["talk", "Place to talk"],
] as const;

const VIEWS = [
  ["map", "Map"],
  ["list", "List"],
] as const;

const TABS = [
  ["find", "Find"],
  ["seat", "My seat"],
  ["times", "Best times"],
] as const;

type Tab = (typeof TABS)[number][0];

const withSeating = (plan: Plan, kind: Seating | null): Plan =>
  kind ? { ...plan, zones: plan.zones.filter((zone) => zone.seating === kind) } : plan;

type Props = { code: string; plan: Plan; zone?: string; helper: boolean };

export function RoomWorkspace({ code, plan: serverPlan, zone: linkedZone, helper }: Props) {
  const link = useRoom(code, serverPlan);
  const sensor = useSensor(code, link.send);
  const { history, failed, retry } = useHistory(code, sensor.saved);
  const owner = useOwner(code);
  const now = useNow(10_000);
  const origin = usePhoneOrigin();
  const [intent, setIntent] = useState<Intent>("focus");
  const [wanted, setWanted] = useState<Seating | null>(null);
  const [view, setView] = useState<"map" | "list">("map");
  const [tab, setTab] = useState<Tab>("find");
  const [picked, setPicked] = useState<string | null>(linkedZone ?? null);
  const [seat, setSeat] = useState<string | null>(null);
  const [heldBest, setHeldBest] = useState<string>();
  const [signShown, setSignShown] = useState(false);
  const [studying, setStudying] = useState(false);
  const timer = useSession(code);
  const log = useStudyLog(code);

  const { plan, period } = useMemo(() => rulesNow(link.plan, now), [link.plan, now]);
  const room = { ...link, plan, period };
  const { readings } = room;
  const earlier = useMemo(
    () => earlierReadings(plan, readings, history?.recent ?? [], now),
    [plan, readings, history, now]
  );
  const alert = useQuietAlert(plan, readings);
  const kinds = [...new Set(plan.zones.map((zone) => zone.seating))];
  const seating = wanted && kinds.includes(wanted) ? wanted : null;
  const suited = withSeating(plan, seating);
  const bestFor = (need: Intent, kind: Seating | null, held?: string) => {
    const fitting = withSeating(plan, kind);
    return (
      bestSpot(fitting, readings, need, held, earlier) ??
      (kind && need === "focus" ? fitting.zones[0] : undefined)
    );
  };
  const best = bestFor(intent, seating, heldBest);
  if (best?.id !== heldBest) setHeldBest(best?.id);

  useEffect(() => {
    void claimFromAddress(code);
    rememberRoom(code);
  }, [code]);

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

  const open = (next: Tab) => {
    setTab(next);
    if (!isUpright()) return;
    setPicked(null);
    scrollTo(0, 0);
  };
  const sitAt = (zoneId: string | null) => {
    setSeat(zoneId);
    room.sit(zoneId);
    setStudying(false);
    if (zoneId) open("seat");
  };

  const known = { ...earlier, ...readings };
  const bestShown = best && known[best.id] ? best.id : undefined;
  const select = (id: string) => setPicked(id === picked ? null : id);
  const unheard = room.settled && liveCount(plan, known) === 0;
  const masked = findZone(plan, seat) ?? sensorZone;
  const speech = masked ? (readings[masked.id]?.speechEnergy ?? 0) : loudestLevel(readings);
  const mask = useMask(speech);
  const levels = plan.zones.flatMap((zone) => readings[zone.id]?.dbLevel ?? []);
  const averageDb = levels.length
    ? levels.reduce((sum, db) => sum + db, 0) / levels.length
    : null;

  const listeningElsewhere = sensorZone && chosen?.id !== sensorZone.id;
  const lastPlace = findZone(plan, sensor.lastPlace);
  const hasNotice = Boolean(alert.calmZone || listeningElsewhere || lastPlace);
  const seatZone = findZone(plan, seat) ?? findZone(plan, timer.session?.zoneId ?? null);
  const seatReading = seatZone && readings[seatZone.id];
  const bestReading = best && readings[best.id];
  const quieter =
    seatReading && bestReading && RANK[bestReading.state] < RANK[seatReading.state]
      ? best
      : undefined;

  const show = (zoneId: string) => {
    open("find");
    setPicked(zoneId);
  };

  const pointAt = (zone: Zone): Done => {
    const reading = known[zone.id];
    const age = readings[zone.id]
      ? "right now"
      : reading && `${minutesText(minutesSince(reading.timestamp, Date.now()))} ago`;
    return {
      text: zone.name,
      note: reading
        ? `${reading.state} ${age}, ${Math.round(reading.dbLevel)} dB`
        : "Nobody is listening there, so check before you sit",
      state: reading?.state,
      press: { label: "Open", run: () => show(zone.id) },
    };
  };

  const carryOut = (steps: readonly Step[]): Done[] => {
    let found = best;
    let sitting = findZone(plan, seat);

    const act = (step: Step): Done[] => {
      const { action, minutes, days, sound } = step;
      const kind = step.seating || null;
      if (action === "find_quiet" || action === "find_talk") {
        const need = action === "find_talk" ? "talk" : "focus";
        found = bestFor(need, kind);
        setIntent(need);
        setWanted(kind);
        open("find");
        setPicked(null);
        return [found ? pointAt(found) : { text: "No zone in this room fits that." }];
      }
      if (action === "mask_off") {
        mask.stop();
        return [{ text: "Focus mask off" }];
      }
      if (action === "mask_on") {
        const chosenSound = sound || mask.sound;
        const start = () => {
          mask.start(chosenSound);
          return Promise.resolve("Focus mask on");
        };
        const note = MASK_SOUND[chosenSound];
        // Browsers only let sound start soon after a tap.
        if (navigator.userActivation?.isActive === false)
          return [{ text: "Focus mask", note, press: { label: "Turn on", run: start } }];
        void start();
        return [{ text: "Focus mask on", note }];
      }
      if (action === "plan") {
        const hours = Math.min(3, Math.max(1, Math.round(minutes / 60) || 2));
        const { day, visits } = visitsOn(
          withSeating(link.plan, kind),
          history?.week ?? [],
          days,
          hours,
          Date.now()
        );
        const name = days === 0 ? "Later today" : days === 1 ? "Tomorrow" : dayName(day);
        if (visits.length === 0)
          return [{ text: `${name}: too few readings to name a calm stretch that long.` }];
        return visits.slice(0, 2).map(({ zone, from, to, avgDb, state }) => ({
          text: `${name}, ${hourLabel(from)} to ${hourLabel(to)}`,
          note: `${zone.name}, usually ${state.toLowerCase()}, near ${Math.round(avgDb)} dB`,
          state,
        }));
      }

      const named =
        step.zone === SEAT ? sitting : step.zone === BEST ? found : findZone(plan, step.zone);
      const zone = named ?? sitting ?? found;
      if (!zone) return [{ text: "Pick a zone on the map first, so Tala knows which one you mean." }];
      if (action === "sit") {
        sitting = zone;
        sitAt(zone.id);
        return [{ text: `You are checked in at ${zone.name}` }];
      }
      if (action === "timer") {
        timer.begin(zone.id, minutes);
        return [{ text: `Timer running for ${minutesText(minutes)}`, note: zone.name }];
      }
      if (action === "show") return [pointAt(zone)];
      if (!readings[zone.id])
        return [{ text: `No phone is listening at ${zone.name}, so Tala cannot do that there.` }];
      if (action === "watch") {
        alert.watch(zone.id);
        return [
          {
            text: `Watching ${zone.name}`,
            note: `Tala speaks up after ${minutesText(CALM_MINUTES)} of quiet. Keep this page open.`,
          },
        ];
      }
      return [
        {
          text: `Ask ${zone.name} for quiet`,
          note: "A soft pulse on the phone there. Nobody sees who asked.",
          press: { label: "Ask them", run: () => askForQuiet(room, zone.id) },
        },
      ];
    };
    return steps.flatMap(act);
  };

  const noisy = Boolean(seatReading && seatReading.state !== "Quiet" && seatZone.use !== "group");
  const ideas = [
    noisy ? "It’s too loud here" : "Sit me at the best spot for 50 minutes",
    kinds.includes("computers")
      ? "Two hours at a computer tomorrow"
      : "When is it quiet tomorrow for two hours?",
    "Somewhere I can take a call",
  ];

  const notesFor = (zoneId: string) =>
    [
      zoneId === seat && "Your seat",
      zoneId === sensorId && "This device",
      zoneId === alert.watched && "Waiting for quiet",
    ].filter((note) => note !== false);

  return (
    <div className={`room-page flex min-h-dvh flex-col ${hasNotice ? "has-notice" : ""} ${helper ? "can-ask" : ""}`}>
      <SiteHeader>
        <p className="min-w-0 py-2 text-sm wrap-anywhere">{code}</p>
        <p className="hidden text-sm text-muted md:block" role="status">
          {CONNECTION[room.connection]}
        </p>
        <nav aria-label="Room" className="ml-auto flex shrink-0 gap-5 text-sm sm:ml-4">
          {owner && (
            <Link href={`/room/${code}/desk`} className="link inline-flex min-h-11 items-center">
              Front desk
            </Link>
          )}
          {!owner && (
            <Link href="/guide" className="link inline-flex min-h-11 items-center sm:hidden">
              How to use
            </Link>
          )}
          <a
            href={`/room/${code}/kiosk`}
            target="_blank"
            rel="noreferrer"
            className="link inline-flex min-h-11 items-center max-sm:hidden"
          >
            Room screen
          </a>
        </nav>
      </SiteHeader>
      {room.connection === "offline" && (
        <p role="alert" className="tone-murmur px-4 py-2.5 text-sm font-medium sm:px-8">
          The live connection dropped. Reconnecting, so the map may be out of date.
        </p>
      )}
      {(period || plan.notice) && (
        <div
          role="status"
          className="flex flex-wrap gap-x-6 gap-y-1 bg-accent px-4 py-2.5 text-sm text-on-accent sm:px-8"
        >
          {period && <p className="font-medium">{periodText(period)}</p>}
          {plan.notice && <p>{plan.notice}</p>}
        </div>
      )}

      <main className="px-4 pt-5 pb-12 sm:px-8 sm:pt-8 sm:pb-20">
        <div className="room-grid" data-tab={tab} style={planShape(sizeOf(plan))}>
          <div className="plan-fit">
            <Answer
              plan={plan}
              readings={readings}
              earlier={earlier}
              settled={room.settled}
              intent={intent}
              seating={seating}
              best={best}
              seat={seat}
              history={history}
              now={now}
            >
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
                <div className="finder">
                  <fieldset>
                    <legend className="mb-2 text-sm text-muted max-sm:sr-only">I need a</legend>
                    <Segments
                      name="intent"
                      value={intent}
                      options={INTENTS}
                      onChange={setIntent}
                      className="w-full"
                    />
                  </fieldset>
                  {kinds.length > 1 && (
                    <Choice
                      label="Kind of seat"
                      hideLabel
                      value={seating ?? ""}
                      onChange={(kind) => setWanted(kinds.find((one) => one === kind) ?? null)}
                      options={[
                        ["", "Any seat"],
                        ...kinds.map((kind) => [kind, SEATING_LABEL[kind]] as const),
                      ]}
                    />
                  )}
                  <fieldset>
                    <legend className="sr-only">Show the zones as</legend>
                    <Segments name="view" value={view} options={VIEWS} onChange={setView} />
                  </fieldset>
                </div>
              )}
            </Answer>
            <div className="mt-4 sm:mt-5 short:mt-0">
              {view === "list" && !unheard ? (
                <ZoneList
                  zones={rankZones(suited, readings, intent, best?.id, earlier)}
                  history={history}
                  {...{ readings, earlier, now, notesFor }}
                  selected={picked}
                  best={bestShown}
                  onSelect={select}
                />
              ) : (
                <FloorPlan
                  plan={plan}
                  readings={readings}
                  earlier={earlier}
                  now={now}
                  seats={room.seats}
                  levelOf={levelOf}
                  signalOf={signalOf}
                  selected={picked}
                  best={bestShown}
                  notesFor={notesFor}
                  onSelect={select}
                />
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
              {(["Quiet", "Murmur", "Loud"] as const).map((state) => (
                <span key={state} className="flex items-center gap-2">
                  <StateMark state={state} /> {state}
                </span>
              ))}
              {(view === "map" || unheard) && <FloorKey />}
              <span>
                {liveCount(plan, readings)} of {plan.zones.length} zones listening. Decibels are
                approximate.
              </span>
              <Link href="/guide#map" className="link inline-flex min-h-11 items-center text-ink">
                How to read the map
              </Link>
            </div>
          </div>

          {!seatZone && (
            <div className="room-sit">
              <SitDown zones={plan.zones} best={best?.id} onSit={sitAt} />
            </div>
          )}

          <div className="room-side">
            <Sheet label="Zone details" open={Boolean(chosen)} onClose={() => setPicked(null)}>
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
            </Sheet>
            {seatZone && (
              <Seat
                zone={seatZone}
                reading={seatReading}
                seated={seat === seatZone.id}
                timer={timer}
                history={history}
                onLeave={() => sitAt(null)}
                onKeep={log.add}
                onStudy={() => setStudying(true)}
              />
            )}
            <FocusMask
              mask={mask}
              speech={speech}
              follows={masked?.name ?? "the room"}
              listening={sensorId !== null}
            />
            {log.entries.length > 0 && (
              <StudyLog entries={log.entries} now={now} onClear={log.clear} />
            )}
            <RoomScreen code={code} room={room} />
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
            {history && history.week.length > 0 && now > 0 && (
              <VisitPlanner plan={link.plan} history={history} now={now} />
            )}
            <Share code={code} />
          </div>
        </div>
      </main>
      {helper && (
        <Ask
          code={code}
          known={known}
          seat={seat}
          noisy={noisy}
          ideas={ideas}
          onSteps={carryOut}
        />
      )}
      <SiteFooter />

      <nav aria-label="Parts of this room" className="room-tabs brand">
        {TABS.map(([name, label]) => (
          <button
            key={name}
            type="button"
            aria-current={tab === name ? "true" : undefined}
            onClick={() => open(name)}
          >
            {name === "seat" && seat && seatReading && (
              <StateMark state={seatReading.state} plain />
            )}
            {label}
          </button>
        ))}
      </nav>

      <div className="pointer-events-none fixed inset-x-4 bottom-[calc(1rem+var(--dock,0px))] z-30 grid max-sm:bottom-[calc(var(--tabs)+0.75rem)] max-sm:z-10 justify-items-start gap-2 text-sm font-medium *:pointer-events-auto *:flex *:items-center *:gap-3 *:rounded-lg *:border *:border-edge *:bg-paper *:p-1.5 *:pl-4 sm:inset-x-8">
        {alert.calmZone && (
          <div role="alert">
            {alert.calmZone.name} has been quiet for {CALM_MINUTES} minutes
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (alert.calmZone) show(alert.calmZone.id);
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
      {studying && seatZone && (
        <StudyView
          zone={seatZone}
          reading={seatReading}
          timer={timer}
          history={history}
          quieter={quieter}
          onKeep={log.add}
          onAsk={() => askForQuiet(room, seatZone.id)}
          onShow={(zoneId) => {
            setStudying(false);
            show(zoneId);
          }}
          onClose={() => setStudying(false)}
        />
      )}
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
