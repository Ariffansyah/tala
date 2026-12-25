"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BEST, SEAT, type Step } from "@/lib/ask";
import { hourLabel, minutesText } from "@/lib/clock";
import { dayName, earlierReadings, usualSpot, visitsOn } from "@/lib/history";
import { MASK_SOUND } from "@/lib/mask";
import { useOwnerLink } from "@/lib/owner";
import { groupAt, spacesNow, type Space } from "@/lib/people";
import { findZone, SEATING_LABEL, sizeOf, type Plan, type Seating, type Zone } from "@/lib/plan";
import {
  bestSpot,
  liveCount,
  loudestLevel,
  RANK,
  rankZones,
  SAMPLE_CODE,
  type Intent,
} from "@/lib/readings";
import { periodText, rulesNow } from "@/lib/rules";
import { PACES, phaseAt } from "@/lib/session";
import { useHistory } from "@/lib/useHistory";
import { useMask } from "@/lib/useMask";
import { useNow } from "@/lib/useNow";
import { usePhoneOrigin } from "@/lib/useOrigin";
import { CALM_MINUTES, useQuietAlert } from "@/lib/useQuietAlert";
import { useRoom } from "@/lib/useRoom";
import { useSensor } from "@/lib/useSensor";
import { useStudy, useStudyLog } from "@/lib/useStudy";
import { rememberRoom } from "@/lib/visited";
import { Answer } from "./Answer";
import { Ask, type Done } from "./Ask";
import { Asked } from "./Asked";
import { Choice } from "./Choice";
import { FloorKey } from "./FloorKey";
import { FloorPlan, minutesSince } from "./FloorPlan";
import { FocusMask } from "./FocusMask";
import { Fold } from "./Fold";
import { Nudge } from "./Nudge";
import { OwnerCard } from "./OwnerCard";
import { isUpright, planShape } from "./PlanSheet";
import { QrCode } from "./QrCode";
import { QuietHours } from "./QuietHours";
import { Seat } from "./Seat";
import { Segments } from "./Segments";
import { Share } from "./Share";
import { Sheet } from "./Sheet";
import { BackLink, Page } from "./Shell";
import { SitDown } from "./SitDown";
import { StateMark } from "./StateMark";
import { StudyView } from "./StudyView";
import { StudyWeek } from "./StudyWeek";
import { TableSign } from "./TableSign";
import { ZoneList } from "./ZoneList";
import { askForQuiet, ZonePanel } from "./ZonePanel";

const VIEWS = [
  ["map", "Map"],
  ["list", "List"],
] as const;

type Tab = "find" | "seat" | "times" | "ask";

const withSeating = (plan: Plan, kind: Seating | null): Plan =>
  kind ? { ...plan, zones: plan.zones.filter((zone) => zone.seating === kind) } : plan;

type Props = { code: string; plan: Plan; zone?: string; helper: boolean };

export function RoomWorkspace({ code, plan: serverPlan, zone: linkedZone, helper }: Props) {
  const sample = code === SAMPLE_CODE;
  const link = useRoom(code, serverPlan);
  const sensor = useSensor(code, link.send);
  const { history, failed, checkedAt, retry } = useHistory(code, sensor.saved);
  const now = useNow(10_000);
  const origin = usePhoneOrigin();
  const [intent, setIntent] = useState<Intent>("focus");
  const [wanted, setWanted] = useState<Seating | null>(null);
  const [view, setView] = useState<"map" | "list">("map");
  const [choosing, setChoosing] = useState(false);
  const [tab, setTab] = useState<Tab>("find");
  const [picked, setPicked] = useState<string | null>(linkedZone ?? null);
  const [chosenSeat, setChosenSeat] = useState<string | null>();
  const [space, setSpace] = useState<Space | null>(null);
  const [heldBest, setHeldBest] = useState<string>();
  const [signShown, setSignShown] = useState<string | null>(null);
  const [studying, setStudying] = useState(false);
  const study = useStudy(code, link.plan, history, checkedAt);
  const log = useStudyLog(code);

  const { plan, period } = useMemo(() => rulesNow(link.plan, now), [link.plan, now]);
  const room = { ...link, plan, period };
  const { readings, people, self } = link;
  const earlier = useMemo(
    () => earlierReadings(plan, readings, history?.recent ?? [], now),
    [plan, readings, history, now]
  );
  const spaces = useMemo(() => spacesNow(people, now), [people, now]);
  const alert = useQuietAlert(plan, readings);
  const kinds = [...new Set(plan.zones.map((zone) => zone.seating))];
  const seating = wanted && kinds.includes(wanted) ? wanted : null;
  const suited = withSeating(plan, seating);
  const bestFor = (need: Intent, kind: Seating | null, held?: string) => {
    const fitting = withSeating(plan, kind);
    return (
      bestSpot(fitting, readings, need, held, earlier, spaces) ??
      (kind && need === "focus" ? fitting.zones[0] : undefined)
    );
  };
  const best = bestFor(intent, seating, heldBest);
  if (best?.id !== heldBest) setHeldBest(best?.id);

  useOwnerLink(code);
  useEffect(() => {
    if (!sample) rememberRoom(code);
  }, [code, sample]);

  const sensorId = sensor.zoneId;
  const sensorSignal = sensor.engine?.signal;
  const signalOf = useCallback(
    (id: string) => (id === sensorId ? sensorSignal : undefined),
    [sensorId, sensorSignal]
  );

  const chosen = findZone(plan, picked);
  const shown = chosen ?? best ?? plan.zones[0];
  const sensorZone = findZone(plan, sensorId);
  const zoneRemoved = sensorId !== null && !sensorZone;
  const stopSensor = sensor.stop;
  useEffect(() => {
    if (zoneRemoved) stopSensor();
  }, [zoneRemoved, stopSensor]);

  // After a reload a running timer still knows where you sit.
  const timing = study.session && phaseAt(study.session, now) ? study.session : null;
  if (chosenSeat === undefined && timing) setChosenSeat(timing.zoneId);
  const seat = chosenSeat ?? null;
  const shared = timing?.zoneId === seat ? timing : null;
  const { sit } = link;
  useEffect(() => {
    if (!seat) return sit(null);
    const timer = shared && {
      startedAt: shared.startedAt,
      focus: shared.focus,
      rest: shared.rest,
      count: shared.count,
    };
    sit({ zoneId: seat, ...(space && { space }), ...(timer && { timer }) });
  }, [sit, seat, space, shared]);

  const open = (next: Tab) => {
    setTab(next);
    if (!isUpright()) return;
    setPicked(null);
    scrollTo(0, 0);
  };
  const sitAt = (zoneId: string | null) => {
    if (zoneId !== seat) setSpace(null);
    if (zoneId) study.move(zoneId);
    else study.end();
    setChosenSeat(zoneId);
    if (zoneId) setIntent("focus");
    else setStudying(false);
  };
  const sitDown = (zoneId: string) => {
    sitAt(zoneId);
    open("seat");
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

  const listeningElsewhere =
    sensor.status === "live" && sensorZone && chosen?.id !== sensorZone.id;
  const lastPlace = findZone(plan, sensor.lastPlace);
  const hasNotice = Boolean(alert.calmZone || listeningElsewhere || lastPlace);
  const seatZone = findZone(plan, seat);
  const seatReading = seatZone && readings[seatZone.id];
  const bestReading = best && readings[best.id];
  const quieter =
    seatReading &&
    bestReading &&
    seatZone.use !== "group" &&
    RANK[bestReading.state] < RANK[seatReading.state]
      ? best
      : undefined;
  const groupOf = (zoneId: string) => groupAt(people, zoneId, self, now);

  const show = (zoneId: string) => {
    open("find");
    setPicked(zoneId);
  };

  const pointAt = (zone: Zone): Done => {
    const reading = known[zone.id];
    const age = readings[zone.id]
      ? "right now"
      : reading && `${minutesText(minutesSince(reading.timestamp, now))} ago`;
    return {
      text: zone.name,
      note: reading
        ? `${reading.state} ${age}, ${Math.round(reading.dbLevel)} dB`
        : "Nobody is listening there, so check before you sit",
      state: reading?.state,
      press: { label: "Show it", run: () => show(zone.id) },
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
        const hour = new Date().getHours();
        found =
          bestFor(need, kind, heldBest) ??
          (need === "focus"
            ? usualSpot(withSeating(plan, kind), history?.week ?? [], hour)?.zone
            : undefined);
        setIntent(need);
        setWanted(kind);
        setPicked(null);
        if (found) return [pointAt(found)];
        return [
          {
            text:
              need === "focus"
                ? "Nobody has measured this room lately, so Tala cannot name a calm spot."
                : "No spot in this room fits that.",
          },
        ];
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
        if (!history)
          return [{ text: "The earlier readings have not loaded, so ask again in a moment." }];
        const hours = minutes > 0 ? Math.min(3, Math.ceil(minutes / 60)) : 2;
        const { day, visits } = visitsOn(
          withSeating(link.plan, kind),
          history.week,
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

      const named = step.zone === SEAT ? sitting : findZone(plan, step.zone);
      const zone = step.zone === BEST ? found : (named ?? sitting ?? found);
      if (!zone) return [{ text: "Pick a spot on the map first, so Tala knows which one you mean." }];
      const seatPress = { label: "My seat", run: () => open("seat") };
      if (action === "sit") {
        sitting = zone;
        sitAt(zone.id);
        return [{ text: `You are checked in at ${zone.name}`, press: seatPress }];
      }
      if (action === "timer") {
        sitting = zone;
        sitAt(zone.id);
        const pace = PACES.find(({ focus }) => focus === minutes) ?? PACES[0];
        study.begin(zone.id, { focus: minutes, rest: pace.rest, count: 1 });
        return [
          { text: `Timer running for ${minutesText(minutes)}`, note: zone.name, press: seatPress },
        ];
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

  const mapAvailable = view === "map" || unheard;
  const tabs: [Tab, string][] = [
    ["find", "Find"],
    ["seat", "My seat"],
    ["times", "Best times"],
    ...(helper ? ([["ask", "Ask"]] as [Tab, string][]) : []),
  ];

  const after = (
    <>
      <nav aria-label="Parts of this room" className="room-tabs">
        {tabs.map(([name, label]) => (
          <button
            key={name}
            type="button"
            aria-current={tab === name ? "true" : undefined}
            onClick={() => open(name)}
          >
            {name === "seat" && seatReading && <StateMark state={seatReading.state} />}
            {label}
          </button>
        ))}
      </nav>

      <div className="notices">
        {sensorZone && signShown !== sensorZone.id && (
          <Asked
            key={sensorZone.id}
            zone={sensorZone}
            nudges={room.nudges + (room.asks[sensorZone.id] ?? 0)}
          />
        )}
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
            <span>{sensor.problem ?? `This device was listening at ${lastPlace.name}`}</span>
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
          study={study}
          group={groupOf(seatZone.id)}
          history={history}
          quieter={quieter}
          onAsk={() => askForQuiet(room, seatZone.id)}
          onMove={sitAt}
          onClose={() => setStudying(false)}
        />
      )}
      {sensorZone && signShown === sensorZone.id && (
        <TableSign
          zone={sensorZone}
          period={period}
          sensor={sensor}
          nudges={room.nudges + (room.asks[sensorZone.id] ?? 0)}
          onClose={() => setSignShown(null)}
        />
      )}
    </>
  );

  return (
    <Page
      back={<BackLink href="/" to="Home" />}
      code={code}
      name={sample ? "Sample room" : code}
      state={(seatReading ?? bestReading)?.state}
      className={`room-page ${hasNotice ? "has-notice" : ""}`}
      after={after}
    >
      <div className="mb-5 grid gap-2 empty:hidden">
        {sample && (
          <p className="text-sm text-muted">
            The readings and the people here are made up, so you can try everything.{" "}
            <Link href="/#room-code" className="link -my-3 inline-block py-3 text-ink">
              Open a real room
            </Link>
          </p>
        )}
        <OwnerCard code={code}>
          <Link href={`/room/${code}/desk`} className="btn">
            Front desk
          </Link>
        </OwnerCard>
        {room.connection === "offline" && (
          <p role="alert" className="note mood-murmur">
            The live connection dropped. Reconnecting, so the map may be out of date.
          </p>
        )}
        {(period || plan.notice) && (
          <div role="status" className="note grid gap-1 bg-soft">
            {period && <p>{periodText(period)}</p>}
            {plan.notice && <p>{plan.notice}</p>}
          </div>
        )}
      </div>

      <div className="room-grid" data-tab={tab} style={planShape(sizeOf(plan))}>
        <div className="room-main">
          <div className="room-find plan-fit">
            <Answer
              {...{ plan, readings, earlier, intent, seating, best, seat, history, now }}
              settled={room.settled}
              allFull={spaces[best?.id ?? ""]?.left === "full"}
            >
              {unheard ? (
                origin && (
                  <div className="hidden items-end gap-4 sm:flex short:hidden">
                    <p className="max-w-[18ch] text-right text-sm text-muted">
                      Scan with a spare phone to add it to the room
                    </p>
                    <QrCode
                      text={`${origin}/room/${code}`}
                      label={`QR code for the room ${code}`}
                      className="size-28"
                    />
                  </div>
                )
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {seatZone ? (
                    <>
                      {quieter && (
                        <button
                          type="button"
                          className="btn btn-big btn-primary"
                          onClick={() => sitAt(quieter.id)}
                        >
                          Move there
                        </button>
                      )}
                      <button
                        type="button"
                        className={`btn btn-big ${quieter ? "" : "btn-primary"}`}
                        onClick={() => setStudying(true)}
                      >
                        Open the study view
                      </button>
                    </>
                  ) : (
                    <>
                      {best && (
                        <button
                          type="button"
                          className="btn btn-big btn-primary px-6"
                          onClick={() => sitDown(best.id)}
                        >
                          Sit here
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-big"
                        aria-pressed={intent === "talk"}
                        onClick={() => setIntent(intent === "talk" ? "focus" : "talk")}
                      >
                        Place to talk
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="link min-h-11 sm:px-2"
                    aria-expanded={choosing}
                    onClick={() => setChoosing(!choosing)}
                  >
                    {seating ? SEATING_LABEL[seating] : "Options"}
                  </button>
                  {choosing && (
                    <div className="grid w-full grid-cols-2 items-end gap-3 short:grid-cols-1">
                      {kinds.length > 1 && (
                        <Choice
                          label="Kind of seat"
                          value={seating ?? ""}
                          onChange={(kind) => setWanted(kinds.find((one) => one === kind) ?? null)}
                          options={[
                            ["", "Any seat"],
                            ...kinds.map((kind) => [kind, SEATING_LABEL[kind]] as const),
                          ]}
                        />
                      )}
                      <Segments
                        name="view"
                        legend="Show the room as"
                        value={view}
                        options={VIEWS}
                        onChange={setView}
                      />
                    </div>
                  )}
                </div>
              )}
            </Answer>
            <div className="mt-5 short:mt-0">
              {mapAvailable ? (
                <FloorPlan
                  {...{ plan, readings, earlier, now, spaces, signalOf, notesFor }}
                  seats={room.seats}
                  selected={picked}
                  best={bestShown}
                  onSelect={select}
                />
              ) : (
                <ZoneList
                  zones={rankZones(suited, readings, intent, best?.id, earlier, spaces)}
                  {...{ readings, earlier, spaces, history, now, notesFor }}
                  selected={picked}
                  best={bestShown}
                  onSelect={select}
                />
              )}
            </div>
            <div className="folds mt-5">
              <Fold
                title="What the map shows"
                note={`${liveCount(plan, readings)} of ${plan.zones.length} spots have a phone listening.`}
              >
                <p className="text-sm text-muted">
                  A higher stack of paper is a louder table. Its colour is the state.
                </p>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                  {(["Quiet", "Murmur", "Loud"] as const).map((state) => (
                    <span key={state} className="flex items-center gap-2">
                      <StateMark state={state} /> {state}
                    </span>
                  ))}
                  <FloorKey />
                  <span className="text-muted">Decibels are approximate.</span>
                  <Link href="/guide#map" className="link inline-flex min-h-11 items-center">
                    How to read the map
                  </Link>
                </div>
              </Fold>
              {!sample && <Share code={code} />}
            </div>
          </div>

          <div className="room-hours grid content-start gap-14">
            <QuietHours
              plan={plan}
              visitPlan={link.plan}
              history={history}
              failed={failed}
              onRetry={retry}
              now={now}
              liveDb={averageDb}
            />
          </div>
        </div>

        <div className="room-extra">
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

          <Sheet label="Spot details" open={Boolean(chosen)} onClose={() => setPicked(null)}>
            <ZonePanel
              code={code}
              zone={shown}
              room={room}
              sensor={sensor}
              earlier={earlier[shown.id]}
              history={history}
              now={now}
              seated={seat === shown.id}
              space={spaces[shown.id]}
              studying={groupOf(shown.id)?.people ?? 0}
              alert={alert}
              onSit={(sitting) => (sitting ? sitDown(shown.id) : sitAt(null))}
              onShowSign={() => setSignShown(shown.id)}
              onClose={() => setPicked(null)}
            />
          </Sheet>

          <div className="room-seat room-side">
            {seatZone ? (
              <Seat
                zone={seatZone}
                reading={seatReading}
                study={study}
                sensor={sensor}
                group={groupOf(seatZone.id)}
                history={history}
                space={space}
                onSpace={(left) => setSpace({ left, at: Date.now() })}
                onLeave={() => sitAt(null)}
                onStudy={() => setStudying(true)}
              />
            ) : (
              <div className="room-sit">
                <SitDown zones={plan.zones} best={best?.id} onSit={sitDown} />
              </div>
            )}
            <StudyWeek log={log} now={now} code={code} />
            <div className="folds">
              <FocusMask
                mask={mask}
                speech={speech}
                follows={masked?.name ?? "the room"}
                listening={sensorId !== null}
              />
              <Nudge code={code} room={room} />
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}
