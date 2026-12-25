import assert from "node:assert/strict";
import { test } from "node:test";
import {
  Classifier,
  LOUD_AT,
  MURMUR_AT,
  nextState,
  stateOf,
  type Frame,
  type RoomState,
  type Snapshot,
} from "./classifier.ts";
import {
  answerSchema,
  BEST,
  briefing,
  MAX_QUESTION,
  parseAnswer,
  parseQuestion,
  SEAT,
  type Step,
} from "./ask.ts";
import { countdown, MINUTE_MS } from "./clock.ts";
import { CLOSES, exampleReadings, OPENS } from "./exampleDay.ts";
import { furnish, itemPieces, places } from "./furniture.ts";
import {
  fitItems,
  isOpening,
  ITEMS,
  MAX_ITEMS,
  newItem,
  placeItem,
  settle,
  shiftItem,
  turnItem,
  type Item,
  type ItemKind,
} from "./interior.ts";
import {
  advice,
  bestVisits,
  byHour,
  calmMinutes,
  EARLIER_MS,
  earlierReadings,
  quietestStretch,
  sessionReport,
  stoppedPhones,
  trendOf,
  usualSpot,
  visitsOn,
  weekCsv,
  type Cell,
} from "./history.ts";
import { aWeight, loudnessMeter } from "./loudness.ts";
import { maskGain } from "./mask.ts";
import { countSeats, groupAt, parsePeople, SPACE_KEEPS_MS, spacesNow } from "./people.ts";
import {
  canPlace,
  DEFAULT_ITEMS,
  DEFAULT_PLAN,
  findSpace,
  findZone,
  newZoneId,
  parsePlan,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  shiftZone,
  TEMPLATES,
  turn,
  type Zone,
} from "./plan.ts";
import {
  bestSpot,
  isRoomCode,
  normalizeRoomCode,
  parseNudge,
  parseReading,
  parseZoneAverage,
  Patience,
  rankZones,
  type ZoneReadings,
} from "./readings.ts";
import { entrance, middle, walkingOrder } from "./route.ts";
import { isSilentAt, roundAt, rulesNow } from "./rules.ts";
import { Signal } from "./signal.ts";
import { sampleHistory, sampleLog, samplePeople, sampleReadings } from "./sampleRoom.ts";
import { finished, minutesIn, parseSession, phaseAt, stretches, type Session } from "./session.ts";
import { rampFor, riseOf, SHEETS, sheetReach } from "./stack.ts";
import { MAX_ENTRIES, parseGoal, parseLog, studyWeek } from "./studyLog.ts";
import { heardLevel, REST_LEVEL, screenLevel } from "./terrain.ts";
import { mix } from "./theme.ts";

const ROOM = { db: 36, bandDb: 34 };
const CLAP = { db: 84, bandDb: 70 };
const CHATTER = { db: 64, bandDb: 62 };
const PAUSE = { db: 45, bandDb: 42 };

function run(
  classifier: Classifier,
  from: number,
  ms: number,
  sound: (elapsed: number) => Omit<Frame, "t">
) {
  const seen: Snapshot[] = [];
  for (let elapsed = 0; elapsed < ms; elapsed += 50) {
    const snapshot = classifier.push({ t: from + elapsed, ...sound(elapsed) });
    if (snapshot) seen.push(snapshot);
  }
  return seen;
}

const settled = () => {
  const classifier = new Classifier();
  run(classifier, 0, 5000, () => ROOM);
  return classifier;
};

const zone = (id: string): Zone => {
  const found = findZone(DEFAULT_PLAN, id);
  assert.ok(found, id);
  return found;
};

test("a clap never leaves Quiet and is counted as a spike", () => {
  const seen = run(settled(), 5000, 6000, (at) => (at < 150 ? CLAP : ROOM));
  assert.ok(seen.every((s) => s.state === "Quiet" && s.speechEnergy < 0.15));
  assert.ok(seen[1].checking);
  assert.equal(seen.at(-1)?.spikesRejected, 1);
  assert.equal(seen.at(-1)?.lastSpikeAt, 5000);
});

test("a one second chair scrape and repeated claps are ignored", () => {
  const scrape = run(settled(), 5000, 6000, (at) => (at < 1000 ? CLAP : ROOM));
  const applause = run(settled(), 5000, 9000, (at) => (at % 700 < 150 ? CLAP : ROOM));
  assert.ok([...scrape, ...applause].every((s) => s.state === "Quiet"));
});

test("a conversation counts even though people pause for most of it", () => {
  const turns = (at: number) => (at % 4000 < 1400 ? CHATTER : ROOM);
  const seen = run(settled(), 5000, 60_000, turns).slice(400);
  assert.ok(seen.every((s) => s.state !== "Quiet"));
  assert.ok((seen.at(-1)?.spikesRejected ?? 99) - seen[0].spikesRejected === 0);
});

test("setting a phone down does not read as noise when listening starts", () => {
  const seen = run(new Classifier(), 0, 8000, (at) => (at < 600 ? CLAP : ROOM));
  assert.ok(seen.every((s) => s.state === "Quiet" && s.dbLevel === ROOM.db));
  assert.equal(seen.at(-1)?.backgroundDb, ROOM.db);
});

test("listening that starts mid conversation only climbs", () => {
  const talk = (at: number) => (at % 400 < 260 ? CHATTER : PAUSE);
  const seen = run(new Classifier(), 0, 20_000, talk);
  const states = seen.map((s) => s.state);
  const changes = states.filter((state, index) => state !== states[index - 1]);
  assert.deepEqual(changes, ["Quiet", "Murmur", "Loud"]);
  assert.equal(seen.at(-1)?.spikesRejected, 0);
});

test("steady ventilation is quiet, talk over it is not, and a loud machine still counts", () => {
  const fan = { db: 49, bandDb: 48 };
  const classifier = new Classifier();
  const before = run(classifier, 0, 20_000, () => fan);
  const during = run(classifier, 20_000, 30_000, (at) => (at % 4000 < 1400 ? CHATTER : fan));
  const after = run(classifier, 50_000, 25_000, () => fan);
  assert.ok(before.every((s) => s.state === "Quiet" && s.dbLevel === fan.db));
  assert.ok(during.slice(200).every((s) => s.state !== "Quiet"));
  assert.equal(after.at(-1)?.state, "Quiet");
  const machine = run(new Classifier(), 0, 20_000, () => ({ db: 75, bandDb: 74 }));
  assert.equal(machine.at(-1)?.state, "Loud");
});

test("the microphone setting moves the reading at once and keeps its history", () => {
  const signal = new Signal();
  for (let t = 0; t < 20_000; t += 50) signal.push({ t, ...ROOM });
  const points = signal.trace.length;
  signal.trim = 12;
  const moved = signal.push({ t: 20_000, ...ROOM });
  assert.equal(moved?.dbLevel, ROOM.db + 12);
  assert.equal(moved?.backgroundDb, ROOM.db + 12);
  assert.equal(signal.trace.length, points + 1);
});

test("a dead microphone is reported as silent whatever its setting", () => {
  const signal = new Signal();
  signal.trim = 40;
  for (let t = 0; t < 5000; t += 50) signal.push({ t, db: 0, bandDb: 0 });
  assert.equal(signal.latest?.silent, true);
  for (let t = 5000; t < 20_000; t += 50) signal.push({ t, ...ROOM });
  assert.equal(signal.latest?.silent, false);
});

test("muting a microphone never reads as a quiet table", () => {
  const classifier = new Classifier();
  const talk = (at: number) => (at % 4000 < 1400 ? CHATTER : PAUSE);
  run(classifier, 0, 30_000, talk);
  const muted = run(classifier, 30_000, 30_000, () => ({ db: 0, bandDb: 0 }));
  const again = run(classifier, 60_000, 20_000, talk);
  assert.ok([...muted, ...again].every((s) => s.silent || s.dbLevel >= PAUSE.db));
  assert.ok(muted.slice(60).every((s) => s.silent));
  assert.ok(again.every((s) => !s.silent && s.backgroundDb >= PAUSE.db));
  const gated = (at: number) => (at % 1000 < 50 ? CHATTER : { db: 0, bandDb: 0 });
  assert.ok(run(new Classifier(), 0, 20_000, gated).slice(20).every((s) => s.silent));
});

test("loudness follows the A curve and the voice band ignores the rest", () => {
  const dB = (power: number) => Math.round(10 * Math.log10(power) * 10) / 10;
  assert.deepEqual([100, 1000, 10_000].map((hz) => dB(aWeight(hz))), [-19.1, 0, -2.5]);
  const measure = loudnessMeter(25, 1024);
  const tone = (hz: number) => new Float32Array(1024).fill(-Infinity).fill(-40, hz / 25, hz / 25 + 1);
  assert.ok(measure(tone(1000)).band > 0);
  assert.equal(measure(tone(5000)).band, 0);
  assert.ok(measure(tone(5000)).total > measure(tone(100)).total);
  assert.deepEqual(measure(new Float32Array(1024).fill(-Infinity)), { total: 0, band: 0 });
});

test("sustained chatter passes through Murmur to Loud and settles again", () => {
  const classifier = settled();
  const talk = (at: number) => (at % 400 < 260 ? CHATTER : PAUSE);
  const heard = run(classifier, 5000, 25_000, talk);
  const rising = heard.map((s) => s.state);
  assert.equal(heard.at(-1)?.spikesRejected, 0);
  assert.equal(rising[20], "Quiet");
  assert.ok(rising.indexOf("Murmur") > 0 && rising.indexOf("Murmur") < rising.indexOf("Loud"));
  assert.equal(rising.at(-1), "Loud");
  assert.equal(run(classifier, 30_000, 25_000, () => ROOM).at(-1)?.state, "Quiet");
});

test("states hold their ground just under a threshold", () => {
  assert.equal(nextState("Quiet", MURMUR_AT - 0.02), "Quiet");
  assert.equal(nextState("Murmur", MURMUR_AT - 0.02), "Murmur");
  assert.equal(nextState("Murmur", LOUD_AT - 0.02), "Murmur");
  assert.equal(nextState("Loud", LOUD_AT - 0.02), "Loud");
});

test("payloads are checked against the plan and stripped to the known fields", () => {
  const good = { zoneId: "quiet-pod", dbLevel: 40, speechEnergy: 0.2, state: "Quiet", timestamp: 1 };
  assert.deepEqual(parseReading({ ...good, audio: "x" }, DEFAULT_PLAN), good);
  for (const bad of [
    { ...good, zoneId: "roof" },
    { ...good, dbLevel: NaN },
    { ...good, state: "Rowdy" },
    { ...good, state: "toString" },
    null,
  ])
    assert.equal(parseReading(bad, DEFAULT_PLAN), null);
  assert.equal(parseZoneAverage({ zoneId: "quiet-pod", avgDb: 40, speechEnergy: 2 }), null);
});

test("room codes normalize and reject junk", () => {
  assert.equal(normalizeRoomCode("  Lab 204 "), "lab-204");
  assert.ok(isRoomCode("lab-204"));
  for (const bad of ["ab", "-lab", "lab--1", "lab/1", "Lab", "a".repeat(25), 7])
    assert.equal(isRoomCode(bad), false);
});

test("a floor plan is accepted only when every zone is sound", () => {
  for (const { plan } of Object.values(TEMPLATES))
    assert.deepEqual(parsePlan(structuredClone(plan)), plan);
  const pod = zone("quiet-pod");
  assert.deepEqual(parsePlan({ zones: [{ ...pod, script: "x" }], extra: 1 }), { zones: [pod] });
  for (const zones of [
    [],
    [pod, pod],
    [pod, { ...pod, id: "other" }],
    [{ ...pod, x: 20 }],
    [{ ...pod, w: 2 }],
    [{ ...pod, x: 16.5 }],
    [{ ...pod, name: "   " }],
    [{ ...pod, id: "Quiet Pod" }],
    [{ ...pod, use: "constructor" }],
    [{ ...pod, seating: "throne" }],
    [null],
    Array(13).fill(pod),
  ])
    assert.equal(parsePlan({ zones }), null, JSON.stringify(zones[0]));
  assert.equal(parsePlan("plan"), null);
});

test("zones move and resize without leaving the room or overlapping", () => {
  const lounge = zone("lounge");
  const others = DEFAULT_PLAN.zones.filter((z) => z !== lounge);
  assert.deepEqual(shiftZone(lounge, others, 100, 0, "move", false), lounge);
  assert.equal(shiftZone(lounge, others, 3, 0, "move", false)?.x, 3);
  assert.equal(shiftZone(lounge, [], 100, 100, "move", false)?.x, ROOM_WIDTH - lounge.w);
  assert.equal(shiftZone(lounge, others, -100, 0, "size", false)?.w, 3);
  assert.deepEqual(shiftZone(lounge, others, 0, -5, "move", false), lounge);

  const raised = shiftZone(lounge, [], 0, -2, "move", true);
  assert.ok(raised);
  assert.equal(turn(raised, ROOM_WIDTH).y, turn(lounge, ROOM_WIDTH).y - 2);
  const grown = shiftZone(raised, [], 0, 1, "size", true);
  assert.ok(grown);
  assert.equal(turn(grown, ROOM_WIDTH).h, turn(raised, ROOM_WIDTH).h + 1);
  assert.equal(turn(grown, ROOM_WIDTH).y, turn(raised, ROOM_WIDTH).y);
});

test("a new zone finds free space and a free id", () => {
  const space = findSpace(DEFAULT_PLAN.zones);
  assert.ok(space === null || canPlace(space, DEFAULT_PLAN.zones));
  assert.ok(findSpace([]));
  assert.equal(findSpace([{ x: 0, y: 0, w: ROOM_WIDTH, h: ROOM_HEIGHT }]), null);
  const [zone] = DEFAULT_PLAN.zones;
  assert.ok(parsePlan({ zones: [{ ...zone, id: newZoneId() }] }));
  assert.notEqual(newZoneId(), newZoneId());
});

test("the best spot fits what the person needs and does not flicker", () => {
  const readings: ZoneReadings = {};
  const hear = (zoneId: string, state: RoomState, dbLevel: number) => {
    readings[zoneId] = { zoneId, state, dbLevel, speechEnergy: 0.2, timestamp: 0 };
  };
  assert.equal(bestSpot(DEFAULT_PLAN, readings, "focus"), undefined);
  assert.equal(bestSpot(DEFAULT_PLAN, readings, "talk")?.use, "group");
  hear("lounge", "Quiet", 30);
  hear("window-row", "Murmur", 38);
  hear("quiet-pod", "Quiet", 44);
  hear("stacks", "Quiet", 41);
  assert.equal(bestSpot(DEFAULT_PLAN, readings, "focus")?.id, "stacks");
  assert.equal(bestSpot(DEFAULT_PLAN, readings, "focus", "quiet-pod")?.id, "quiet-pod");
  assert.equal(bestSpot(DEFAULT_PLAN, readings, "talk")?.id, "lounge");
  assert.deepEqual(
    rankZones(DEFAULT_PLAN, readings, "focus").map(({ id }) => id),
    ["stacks", "quiet-pod", "window-row", "lounge", "center-table", "corner-booth"]
  );
});

test("the room screen stays cool for twenty seconds, then warms and cools again", () => {
  const patience = new Patience();
  const table = zone("center-table");
  const at = (seconds: number, state: RoomState = "Loud") =>
    patience.warmth(table, state, seconds * 1000);
  assert.equal(patience.warmth(table, undefined, 0), 0);
  assert.equal(at(1), 0);
  assert.equal(at(21), 0);
  assert.ok(at(31) > 0.3 && at(31) < 0.4);
  assert.ok(at(32, "Quiet") > 0);
  assert.ok(at(36) > 0.2);
  assert.equal(at(90), 1);
  assert.ok(at(94, "Quiet") < 1);
  assert.equal(at(100, "Quiet"), 0);
});

test("only talk that breaks the zone's rule warms the room screen", () => {
  const after = (id: string, state: RoomState) => {
    const patience = new Patience();
    patience.warmth(zone(id), state, 0);
    return patience.warmth(zone(id), state, 60_000);
  };
  assert.equal(after("lounge", "Loud"), 0);
  assert.equal(after("center-table", "Murmur"), 0);
  assert.equal(after("quiet-pod", "Murmur"), 0.5);
});

test("contour colours always agree with the state", () => {
  for (let speech = 0; speech <= 1; speech += 0.01) {
    assert.equal(stateOf(screenLevel(speech, 0)), "Quiet");
    assert.equal(stateOf(heardLevel(speech)), stateOf(speech));
    assert.ok(heardLevel(speech) >= REST_LEVEL);
  }
  assert.equal(stateOf(screenLevel(0.8, 1)), "Loud");
  assert.equal(heardLevel(undefined), 0);
});

test("a louder stack reaches further, and higher sheets reach less far", () => {
  const reach = [1, 2, 3, 4, 5, 6].map((sheet) => sheetReach(1, sheet));
  assert.deepEqual(reach, reach.toSorted((a, b) => b - a));
  assert.ok(sheetReach(1, 1) > sheetReach(0.4, 1));
  assert.equal(sheetReach(0.4, 6), 0);
  assert.equal(sheetReach(0, 1), 0);
  assert.equal(riseOf(0), 0);
  assert.ok(riseOf(heardLevel(0)) > 1 / SHEETS, "a silent zone still shows one sheet");
  for (const dark of [false, true])
    for (const ramp of Object.values(rampFor(dark))) assert.equal(ramp.length, SHEETS);
});

test("quiet minutes and quiet hours come from the averages", () => {
  const now = 100 * MINUTE_MS;
  const minute = (ago: number, speechEnergy: number, zoneId = "stacks") => ({
    zoneId,
    at: now - ago * MINUTE_MS,
    avgDb: 40,
    speechEnergy,
  });
  const recent = [minute(1, 0.1), minute(2, 0.1), minute(3, 0.1), minute(4, 0.7), minute(5, 0.1)];
  assert.equal(calmMinutes(recent, "stacks", now), 3);
  assert.equal(calmMinutes(recent, "lounge", now), 0);
  assert.equal(calmMinutes([minute(9, 0.1)], "stacks", now), 0);
  assert.equal(quietestStretch([]), null);
  const hours = [38, 39, 45, 57].map((avgDb, index) => ({
    hour: 8 + index,
    avgDb,
    speechEnergy: 0.2,
    minutes: 60,
  }));
  assert.equal(quietestStretch(hours.slice(0, 2)), null);
  assert.deepEqual(quietestStretch(hours), { from: 8, to: 10 });
  const glimpse = { hour: 3, avgDb: 30, speechEnergy: 0, minutes: 1 };
  assert.deepEqual(quietestStretch([glimpse, ...hours]), { from: 8, to: 10 });
});

test("the mask idles below the threshold and is capped above it", () => {
  assert.equal(maskGain(0), maskGain(MURMUR_AT));
  assert.ok(maskGain(0.6) > maskGain(0.4));
  assert.ok(maskGain(1) <= 0.5);
});

const settings = {
  notice: "The printer is back",
  silentHours: { from: 22, to: 8, timeZone: "Asia/Manila" },
  rounds: { startedAt: 1000, focus: 25, rest: 5, count: 4 },
};

test("room settings are kept with the plan and junk settings are refused", () => {
  assert.deepEqual(parsePlan({ ...DEFAULT_PLAN, ...settings }), { ...DEFAULT_PLAN, ...settings });
  assert.equal(parsePlan({ ...DEFAULT_PLAN, notice: "  a \n b " })?.notice, "a b");
  for (const junk of [
    { notice: " " },
    { notice: "x".repeat(91) },
    { notice: 4 },
    { silentHours: { ...settings.silentHours, from: 24 } },
    { silentHours: { ...settings.silentHours, to: 22 } },
    { silentHours: { ...settings.silentHours, timeZone: "Moon/Base" } },
    { silentHours: null },
    { rounds: { ...settings.rounds, focus: 0 } },
    { rounds: { ...settings.rounds, count: 1.5 } },
    { rounds: "now" },
  ])
    assert.equal(parsePlan({ ...DEFAULT_PLAN, ...junk }), null, JSON.stringify(junk));
});

test("silent hours follow the room's own clock, also past midnight", () => {
  const at = (hour: number) => Date.UTC(2026, 11, 24, hour - 8);
  const night = settings.silentHours;
  assert.deepEqual(
    [21, 22, 23, 24, 31, 32].map((hour) => isSilentAt(night, at(hour))),
    [false, true, true, true, true, false]
  );
  const day = { ...night, from: 9, to: 11 };
  assert.deepEqual(
    [8, 9, 10, 11].map((hour) => isSilentAt(day, at(hour))),
    [false, true, true, false]
  );
});

test("focus rounds switch the house rules and hand them back at the end", () => {
  const { rounds } = settings;
  const at = (minutes: number) => 1000 + minutes * MINUTE_MS;
  assert.deepEqual(
    [0, 24.9, 25, 29.9, 30, 114.9].map((minutes) => {
      const round = roundAt(rounds, at(minutes));
      return round && round.kind !== "silent" ? `${round.kind} ${round.round}` : null;
    }),
    ["focus 1", "focus 1", "rest 1", "rest 1", "focus 2", "focus 4"]
  );
  assert.equal(roundAt(rounds, at(115)), null);
  const plan = { ...DEFAULT_PLAN, rounds };
  const uses = (now: number) => rulesNow(plan, now).plan.zones.map((zone) => zone.use[0]).join("");
  assert.equal(DEFAULT_PLAN.zones.map((zone) => zone.use[0]).join(""), "qssqgg");
  assert.equal(uses(at(5)), "ssssgg");
  assert.equal(uses(at(27)), "gssggg");
  assert.equal(uses(at(200)), "qssqgg");
  assert.equal(rulesNow(plan, at(200)).plan, plan);
  const silent = { ...plan, silentHours: { from: 0, to: 23, timeZone: "UTC" } };
  assert.equal(rulesNow(silent, at(5)).plan.zones.every((zone) => zone.use === "silent"), true);
});

test("nudges and seats from other devices are checked against the plan", () => {
  assert.deepEqual(parseNudge({ timestamp: 1 }, DEFAULT_PLAN), {});
  assert.equal(parseNudge(null, DEFAULT_PLAN), null);
  assert.deepEqual(parseNudge({ zoneId: "lounge", more: 1 }, DEFAULT_PLAN), { zoneId: "lounge" });
  assert.equal(parseNudge({ zoneId: "roof" }, DEFAULT_PLAN), null);
  const presence = {
    a: [{ zoneId: "lounge" }],
    b: [{ zoneId: "lounge" }, { zoneId: "roof" }],
    c: [null, "x", { zoneId: 4 }],
  };
  assert.deepEqual(countSeats(parsePeople(presence, DEFAULT_PLAN)), { lounge: 2 });
  assert.deepEqual(parsePeople(null, DEFAULT_PLAN), []);
});

const cell = (zoneId: string, day: number, hour: number, avgDb: number, more: Partial<Cell> = {}) => ({
  zoneId,
  day,
  hour,
  avgDb,
  speechEnergy: 0.2,
  minutes: 60,
  talk: 0,
  loud: 0,
  ...more,
});

test("a zone measured within half an hour stays on the map until a phone listens again", () => {
  const now = 100 * MINUTE_MS;
  const minute = (zoneId: string, ago: number, avgDb: number, speechEnergy = 0.2) => ({
    zoneId,
    at: now - ago * MINUTE_MS,
    avgDb,
    speechEnergy,
  });
  const recent = [
    minute("lounge", 12, 44),
    minute("lounge", 20, 70, 0.9),
    minute("stacks", EARLIER_MS / MINUTE_MS + 1, 38),
    minute("window-row", 3, 41),
    minute("roof", 1, 30),
  ];
  const live = parseReading(
    { zoneId: "window-row", dbLevel: 50, speechEnergy: 0.5, state: "Murmur", timestamp: now },
    DEFAULT_PLAN
  )!;
  const readings: ZoneReadings = { "window-row": live };
  const earlier = earlierReadings(DEFAULT_PLAN, readings, recent, now);
  assert.deepEqual(Object.keys(earlier), ["lounge"]);
  assert.equal(earlier.lounge?.dbLevel, 44);
  assert.equal(earlier.lounge?.state, "Quiet");

  const measured = { ...earlier, "quiet-pod": { ...live, zoneId: "quiet-pod", state: "Quiet" as const, dbLevel: 38 } };
  assert.equal(bestSpot(DEFAULT_PLAN, readings, "focus", undefined, measured)?.id, "quiet-pod");
  const calm = { "window-row": { ...live, state: "Quiet" as const, dbLevel: 45 } };
  assert.equal(bestSpot(DEFAULT_PLAN, calm, "focus", undefined, measured)?.id, "window-row");
});

test("history adds up by hour and names the zone that is usually quietest", () => {
  const week = [
    cell("window-row", 1, 14, 50),
    cell("window-row", 2, 14, 40, { minutes: 20 }),
    cell("stacks", 1, 14, 44),
    cell("lounge", 1, 14, 30),
    cell("center-table", 1, 14, 20, { minutes: 5 }),
    cell("stacks", 1, 9, 36),
  ];
  const hours = byHour(week.filter((one) => one.zoneId === "window-row"));
  assert.deepEqual(hours.map(({ hour, minutes, avgDb }) => [hour, minutes, avgDb]), [[14, 80, 47.5]]);
  assert.equal(usualSpot(DEFAULT_PLAN, week, 14)?.zone.id, "stacks");
  assert.equal(usualSpot(DEFAULT_PLAN, week, 9), null);
});

test("a visit is planned from whole stays that were measured, and never in a group zone", () => {
  const week = [
    cell("stacks", 1, 9, 44),
    cell("stacks", 1, 10, 40),
    cell("stacks", 1, 11, 36),
    cell("stacks", 1, 13, 20),
    cell("window-row", 1, 9, 39),
    cell("window-row", 1, 10, 39, { speechEnergy: 0.6 }),
    cell("center-table", 1, 9, 10, { minutes: 5 }),
    cell("lounge", 1, 9, 10),
  ];
  const stays = (hours: number, earliest?: number) =>
    bestVisits(DEFAULT_PLAN, week, hours, earliest).map(({ zone, from, to, avgDb, state }) => [
      zone.id,
      from,
      to,
      avgDb,
      state,
    ]);
  assert.deepEqual(stays(2), [
    ["stacks", 10, 12, 38, "Quiet"],
    ["window-row", 9, 11, 39, "Murmur"],
  ]);
  assert.deepEqual(stays(1, 10)[0], ["stacks", 13, 14, 20, "Quiet"]);
  assert.deepEqual(stays(3, 10), []);
});

test("a trend needs a clear change over enough minutes", () => {
  const now = 100 * MINUTE_MS;
  const levels = (latest: number, before: number, count = 14) =>
    Array.from({ length: count }, (_, ago) => ({
      zoneId: "stacks",
      at: now - ago * MINUTE_MS,
      avgDb: ago < 5 ? latest : before,
      speechEnergy: 0.2,
    }));
  assert.equal(trendOf(levels(50, 40), "stacks", now), "louder");
  assert.equal(trendOf(levels(40, 50), "stacks", now), "quieter");
  assert.equal(trendOf(levels(42, 40), "stacks", now), null);
  assert.equal(trendOf(levels(50, 40, 6), "stacks", now), null);
  assert.equal(trendOf(levels(50, 40), "lounge", now), null);
});

test("the front desk hears about a phone that stopped, not about a walk or a live phone", () => {
  const now = 100 * MINUTE_MS;
  const listened = (zoneId: string, ...ago: number[]) =>
    ago.map((minutes) => ({
      zoneId,
      at: now - minutes * MINUTE_MS,
      avgDb: 40,
      speechEnergy: 0.2,
    }));
  const recent = [
    ...listened("stacks", 4, 5, 6),
    ...listened("window-row", 4, 5, 6),
    ...listened("quiet-pod", 1, 2, 3),
    ...listened("lounge", 5),
    ...listened("center-table", 20, 21, 22),
  ];
  const live = {
    "window-row": {
      zoneId: "window-row",
      dbLevel: 40,
      speechEnergy: 0.2,
      state: "Quiet" as const,
      timestamp: now,
    },
  };
  assert.deepEqual(
    stoppedPhones(DEFAULT_PLAN, live, recent, now).map(({ zone, at }) => [zone.id, at]),
    [["stacks", now - 4 * MINUTE_MS]]
  );
});

test("a round that crosses midnight counts on both days", () => {
  const midnight = new Date(2026, 0, 30).getTime();
  const round = { zone: "Pod", room: "lab", minutes: 50, quiet: 25, measured: 50 };
  const endedAt = midnight + 20 * MINUTE_MS;
  const { days, minutes, today } = studyWeek([{ ...round, endedAt }], midnight + 60 * MINUTE_MS);
  assert.deepEqual(days.slice(-2).map((day) => [day.minutes, day.quiet]), [[30, 15], [20, 10]]);
  assert.deepEqual([minutes, today], [50, 20]);
  const aWeekAgo = new Date(2026, 0, 24).getTime() + 20 * MINUTE_MS;
  assert.equal(studyWeek([{ ...round, endedAt: aWeekAgo }], midnight).minutes, 20);
});

test("the study log counts the last seven days and survives junk", () => {
  const day = 24 * 60 * MINUTE_MS;
  const now = new Date(2026, 0, 30, 12).getTime();
  const entry = (daysAgo: number, quiet: number, measured: number) => ({
    zone: "Stacks",
    endedAt: now - daysAgo * day,
    minutes: 25,
    quiet,
    measured,
  });
  const placed = (...entries: ReturnType<typeof entry>[]) =>
    entries.map((one) => ({ ...one, room: "lab" }));
  const week = studyWeek(placed(entry(0, 5, 25), entry(1, 20, 25), entry(2, 0, 0), entry(8, 0, 25)), now);
  assert.equal(week.days.length, 7);
  assert.equal(week.minutes, 75);
  assert.equal(week.today, 25);
  assert.equal(week.quietShare, 0.5);
  assert.deepEqual(week.days.at(-2)?.quiet, 20);
  assert.equal(studyWeek(placed(entry(2, 0, 0)), now).quietShare, null);
  assert.equal(studyWeek(placed(entry(2, 0, 0)), now).best, null);
  const other = { ...entry(3, 24, 25), zone: "Pod", room: "library" };
  assert.deepEqual(studyWeek([...placed(entry(1, 10, 25)), other], now).best, {
    zone: "Pod",
    room: "library",
    share: 0.96,
  });
  assert.equal(parseGoal("90"), 90);
  assert.equal(parseGoal("7"), null);
  assert.deepEqual(parseLog("not json"), []);
  assert.deepEqual(parseLog(JSON.stringify([{ zone: 1 }, entry(1, 1, 1)])), [entry(1, 1, 1)]);
  assert.equal(parseLog(JSON.stringify(Array(MAX_ENTRIES + 9).fill(entry(1, 1, 1)))).length, MAX_ENTRIES);
});

test("advice speaks up only when enough readings contradict the rule", () => {
  const week = [
    cell("stacks", 1, 9, 50, { minutes: 100, talk: 10 }),
    cell("stacks", 1, 12, 60, { minutes: 100, talk: 60 }),
    cell("center-table", 1, 12, 60, { minutes: 200, talk: 150, loud: 60 }),
    cell("window-row", 1, 12, 50, { minutes: 200, talk: 150, loud: 10 }),
    cell("lounge", 1, 12, 40, { minutes: 200, talk: 4 }),
    cell("quiet-pod", 1, 12, 60, { minutes: 60, talk: 60, loud: 60 }),
  ];
  assert.deepEqual(
    advice(DEFAULT_PLAN, week).map(({ zone, use, hour, share }) => [zone.id, use, hour, share]),
    [
      ["stacks", "quiet", 12, 0.35],
      ["center-table", "group", 12, 0.3],
      ["lounge", "quiet", 12, 0.02],
    ]
  );
});

test("a seat timer reports only its own zone and time", () => {
  const minute = (zoneId: string, at: number, speechEnergy: number) => ({
    zoneId,
    at: at * MINUTE_MS,
    avgDb: 40,
    speechEnergy,
  });
  const recent = [
    minute("lounge", 10, 0.1),
    minute("lounge", 11, 0.4),
    minute("lounge", 12, 0.9),
    minute("lounge", 40, 0.1),
    minute("stacks", 11, 0.1),
  ];
  assert.deepEqual(sessionReport(recent, "lounge", 9 * MINUTE_MS, 34 * MINUTE_MS), {
    Quiet: 1,
    Murmur: 1,
    Loud: 1,
    measured: 3,
  });
  assert.equal(countdown(25 * MINUTE_MS), "25:00");
  assert.equal(countdown(61_001), "1:02");
  assert.equal(countdown(-5), "0:00");
});

test("the spreadsheet is in order and safe to open", () => {
  const plan = {
    zones: DEFAULT_PLAN.zones.map((zone) =>
      zone.id === "lounge" ? { ...zone, name: '=1+1, "x"' } : zone
    ),
  };
  const lines = weekCsv(plan, [cell("stacks", 7, 9, 36), cell("lounge", 1, 14, 30.5)]).split("\r\n");
  assert.equal(lines.length, 3);
  assert.equal(lines[1], '"\'=1+1, ""x""",Monday,14,30.5,0.2,60,0,0');
  assert.equal(lines[2], "The Stacks,Sunday,9,36,0.2,60,0,0");
});

test("the walk visits every zone once, nearest first", () => {
  const start = entrance(DEFAULT_PLAN);
  const order = walkingOrder(DEFAULT_PLAN.zones, start);
  assert.equal(new Set(order.map((zone) => zone.id)).size, DEFAULT_PLAN.zones.length);
  const distance = (zone: Zone) =>
    Math.hypot(middle(zone).x - start.x, middle(zone).y - start.y);
  assert.equal(order[0], DEFAULT_PLAN.zones.toSorted((a, b) => distance(a) - distance(b))[0]);
  assert.deepEqual(walkingOrder([], start), []);
});

test("seat dots stay on the furniture and spread out in a fixed order", () => {
  const area = { x: 0, y: 0, w: 12, h: 3 };
  for (const seating of ["desks", "tables", "computers", "booths", "pods", "lounge"] as const) {
    const pieces = furnish(area, seating);
    const spots = places(pieces);
    assert.ok(spots.length > 0, seating);
    assert.equal(new Set(spots.map(({ x, y }) => `${x} ${y}`)).size, spots.length, seating);
    for (const { x, y } of spots)
      assert.ok(
        pieces.some(
          (p) =>
            ["seat", "soft"].includes(p.kind) &&
            x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h
        ),
        seating
      );
  }
  assert.deepEqual(places(furnish(area, "shelves")), []);
});

const HALL = { w: 24, h: 16 };
const corner: Item = { kind: "closed", facing: 0, x: 16, y: 0, w: 8, h: 6 };

test("a room keeps its own size and interior, and junk is refused", () => {
  const plan = { ...DEFAULT_PLAN, size: { w: 30, h: 20 }, items: [...DEFAULT_ITEMS, corner] };
  assert.deepEqual(parsePlan(structuredClone(plan)), plan);
  for (const size of [{ w: 37, h: 20 }, { w: 20, h: 22 }, { w: 24.5, h: 16 }, { w: 10, h: 8 }, null])
    assert.equal(parsePlan({ ...DEFAULT_PLAN, size }), null, JSON.stringify(size));
  for (const item of [
    { ...corner, kind: "toString" },
    { ...corner, x: 17 },
    { ...corner, y: -1 },
    { ...corner, w: 7.3 },
    { ...corner, w: Infinity },
    { ...corner, facing: 4 },
    { ...DEFAULT_ITEMS[0], h: 1 },
    { ...DEFAULT_ITEMS[0], facing: 1 },
    null,
  ])
    assert.equal(parsePlan({ ...DEFAULT_PLAN, items: [item] }), null, JSON.stringify(item));
  assert.equal(parsePlan({ ...DEFAULT_PLAN, items: Array(MAX_ITEMS + 1).fill(corner) }), null);
});

test("names hold only text the database can store, and an id never clashes with an object", () => {
  const [zone] = DEFAULT_PLAN.zones;
  const nameOf = (name: string) => parsePlan({ zones: [{ ...zone, name }] })?.zones[0].name;
  assert.equal(nameOf("Booth \ud83d"), "Booth");
  assert.equal(nameOf("A.\u0000\nB 📚"), "A. B 📚");
  assert.equal(nameOf("\u0000"), undefined);
  assert.equal(parsePlan({ zones: [{ ...zone, id: "constructor" }] }), null);
});

test("the largest allowed plan fits the 8000 characters the database takes", () => {
  const zones = Array.from({ length: 12 }, (_, index) => ({
    ...zone("lounge"),
    id: `${"z".repeat(22)}${10 + index}`,
    name: "n".repeat(24),
    use: "silent" as const,
    seating: "computers" as const,
    x: (index % 6) * 6,
    y: index < 6 ? 0 : 12,
    w: 6,
    h: 12,
  }));
  const item: Item = { kind: "computers", facing: 1, x: 12.5, y: 12.5, w: 10.5, h: 10.5 };
  const plan = parsePlan({
    zones,
    size: { w: 36, h: 24 },
    items: Array(MAX_ITEMS).fill(item),
    notice: "x".repeat(90),
    silentHours: { from: 18, to: 22, timeZone: "America/Argentina/ComodRivadavia" },
    rounds: { startedAt: 1_800_000_000_000, focus: 120, rest: 60, count: 12 },
  });
  assert.ok(plan);
  const spaced = JSON.stringify(plan).replaceAll('":', '": ').replaceAll(",", ", ");
  assert.ok(spaced.length < 8000, String(spaced.length));
});

test("doors and windows stay on walls, also on the walls of a closed corner", () => {
  const door = DEFAULT_ITEMS.find(({ kind }) => kind === "door")!;
  const slid = shiftItem(door, [], 3.2, -1, "move", false, HALL);
  assert.deepEqual([slid.x, slid.y, slid.facing], [15.5, 16, 2]);
  const inner = shiftItem(door, [corner], 6.5, -9, "move", false, HALL);
  assert.deepEqual([inner.x, inner.y, inner.facing], [19, 6, 0]);
  const side = shiftItem(door, [corner], 3, -13, "move", false, HALL);
  assert.deepEqual([side.x, side.facing, side.w, side.h], [16, 1, 0, 2]);
  assert.equal(turnItem(door, [], HALL).facing, 3);
  assert.equal(shiftItem(door, [], 1, 0, "size", false, HALL).w, 3);

  const covered: Item = { kind: "window", facing: 0, x: 18, y: 0, w: 4, h: 0 };
  const [moved] = settle([covered, corner], HALL);
  assert.ok(moved.y === 6 || moved.x + moved.w <= 16, JSON.stringify(moved));
  const second = placeItem(door, [door], HALL);
  assert.ok(second && (second.x >= 14.5 || second.x <= 10.5));
});

test("a room that changes size keeps its corner cut out and everything inside", () => {
  const items = [...DEFAULT_ITEMS, corner, { ...newItem("tables", HALL), x: 21, y: 13 }];
  for (const size of [{ w: 30, h: 20 }, { w: 12, h: 10 }]) {
    const fitted = fitItems(items, HALL, size);
    const cut = fitted.find(({ kind }) => kind === "closed")!;
    assert.deepEqual([cut.x + cut.w, cut.y], [size.w, 0]);
    assert.equal(fitted.find(({ kind }) => kind === "door")!.y, size.h);
    for (const { x, y, w, h } of fitted)
      assert.ok(x >= 0 && y >= 0 && x + w <= size.w && y + h <= size.h);
  }
});

test("every piece turns, stays inside its own space, and is accepted by the server", () => {
  for (const kind of Object.keys(ITEMS) as ItemKind[]) {
    let item = placeItem(newItem(kind, HALL), [], HALL)!;
    for (let quarter = 0; quarter < 4; quarter += 1) {
      assert.ok(parsePlan({ ...DEFAULT_PLAN, items: [item] }), JSON.stringify(item));
      for (const piece of itemPieces(item))
        assert.ok(
          piece.x > item.x - 0.05 &&
            piece.y > item.y - 0.05 &&
            piece.x + piece.w < item.x + item.w + 0.05 &&
            piece.y + piece.h < item.y + item.h + 0.05,
          `${kind} ${quarter}`
        );
      const next = turnItem(item, [], HALL);
      assert.notEqual(next.facing, item.facing);
      if (!isOpening(item)) assert.deepEqual([next.w, next.h], [item.h, item.w]);
      item = next;
    }
  }
});

test("a new piece lands in free space", () => {
  const first = placeItem(newItem("tables", HALL), [], HALL)!;
  const second = placeItem(newItem("tables", HALL), [first], HALL)!;
  assert.ok(Math.abs(second.x - first.x) >= first.w || Math.abs(second.y - first.y) >= first.h);
});

test("mixing reads the short colours the CSS build writes", () => {
  assert.equal(mix("#fff", "#000000", 0.5), "#808080");
  assert.equal(mix("#1a2b3c", "#fff", 0), "#1a2b3c");
});

const step = (change: Partial<Step>) => ({
  action: "show",
  zone: "",
  seating: "",
  sound: "",
  minutes: 0,
  days: 0,
  ...change,
});

const answerWith = (...steps: unknown[]) =>
  parseAnswer(JSON.stringify({ say: "Done.", steps }), DEFAULT_PLAN);

test("the helper can only do things that exist in this room", () => {
  const good = [
    step({ action: "find_quiet", seating: "pods" }),
    step({ action: "sit", zone: BEST }),
    step({ action: "timer", zone: SEAT, minutes: 50 }),
    step({ action: "mask_on", sound: "pink" }),
    step({ action: "plan", minutes: 120, days: 6 }),
  ];
  assert.deepEqual(answerWith(...good)?.steps, good);
  assert.deepEqual(answerWith(...good, ...good)?.steps, good);

  const bad = [
    step({ action: "delete_room" as Step["action"] }),
    step({ action: "toString" as Step["action"] }),
    step({ zone: "rooftop" }),
    step({ seating: "computers" }),
    step({ sound: "loud" as Step["sound"] }),
    step({ action: "timer", minutes: 0 }),
    step({ action: "timer", minutes: 900 }),
    step({ action: "timer", minutes: 25.5 }),
    step({ action: "plan", days: 7 }),
    { action: "sit" },
    null,
  ];
  assert.deepEqual(answerWith(...bad, good[0])?.steps, [good[0]]);
});

test("an answer that cannot be read is refused", () => {
  for (const text of [undefined, "", "{", "[]", '{"say":"Hi"}', '{"say":" ","steps":[]}'])
    assert.equal(parseAnswer(text, DEFAULT_PLAN), null, String(text));
});

test("a strict schema names every field and every zone once", () => {
  const { items } = answerSchema(DEFAULT_PLAN).properties.steps as {
    items: { properties: Record<string, { enum?: string[] }>; required: string[] };
  };
  assert.deepEqual(items.required, Object.keys(items.properties));
  for (const { enum: values = [] } of Object.values(items.properties))
    assert.equal(new Set(values).size, values.length);
  assert.ok(items.properties.zone.enum?.includes("quiet-pod"));
});

test("a question is checked before it reaches the model", () => {
  const reading = { zoneId: "stacks", dbLevel: 38, speechEnergy: 0.1, state: "Quiet", timestamp: 0 };
  const ask = { question: " Where? ", readings: [reading], seat: "lounge", timeZone: "Asia/Jakarta" };
  const parsed = parseQuestion(ask, DEFAULT_PLAN);
  assert.equal(parsed?.question, "Where?");
  assert.equal(parsed?.seat, "lounge");
  assert.deepEqual(Object.keys(parsed?.readings ?? {}), ["stacks"]);
  assert.equal(parseQuestion({ ...ask, seat: "roof" }, DEFAULT_PLAN)?.seat, null);
  assert.deepEqual(
    parseQuestion({ ...ask, readings: [{ ...reading, zoneId: "roof" }] }, DEFAULT_PLAN)?.readings,
    {}
  );
  for (const change of [
    { question: "" },
    { question: "a".repeat(MAX_QUESTION + 1) },
    { readings: "all" },
    { readings: Array(50).fill(reading) },
    { timeZone: "Mars" },
  ])
    assert.equal(parseQuestion({ ...ask, ...change }, DEFAULT_PLAN), null);
});

test("the briefing counts days from the student's own weekday", () => {
  const asked = parseQuestion(
    { question: "Where?", readings: [], seat: null, timeZone: "Asia/Jakarta" },
    DEFAULT_PLAN
  );
  assert.ok(asked);
  // Thursday evening in UTC is already Friday in Jakarta.
  const text = briefing(DEFAULT_PLAN, asked, Date.UTC(2026, 11, 24, 20, 5));
  assert.match(text, /It is Friday, 03:05\./);
  assert.match(text, /0 Friday, 1 Saturday, 2 Sunday, 3 Monday/);
  assert.match(text, /"quiet-pod": Quiet Pod\. .*No phone is listening here\./);
});

test("a visit uses its own weekday, then every day when that one is thin", () => {
  const thursday = new Date(2026, 11, 24, 12).getTime();
  const cell = (day: number, hour: number): Cell => ({
    zoneId: "stacks",
    day,
    hour,
    avgDb: 35,
    speechEnergy: 0.1,
    minutes: 30,
    talk: 0,
    loud: 0,
  });
  const week = [cell(5, 9), cell(4, 10), cell(4, 15)];
  const from = (ahead: number) => {
    const { day, visits, fromThatDay } = visitsOn(DEFAULT_PLAN, week, ahead, 1, thursday);
    return [day, visits[0]?.from, fromThatDay];
  };
  assert.deepEqual(from(0), [4, 15, true]);
  assert.deepEqual(from(1), [5, 9, true]);
  assert.deepEqual(from(4), [1, 9, false]);
});

test("the example day covers every zone and moves the best spot", () => {
  const spots = new Set<string>();
  for (let hour = OPENS; hour <= CLOSES; hour += 0.25) {
    const readings = exampleReadings(hour);
    for (const { id } of DEFAULT_PLAN.zones) assert.ok(parseReading(readings[id], DEFAULT_PLAN), id);
    spots.add(bestSpot(DEFAULT_PLAN, readings, "focus")?.id ?? "none");
  }
  assert.ok(spots.size >= 3 && !spots.has("none"));
});

test("what others say about free seats is checked, dated and dropped when old", () => {
  const now = 1_800_000_000_000;
  const seated = (zoneId: string, space?: unknown) => [{ zoneId, space }];
  const people = parsePeople(
    {
      a: seated("lounge", { left: "plenty", at: now - 5000 }),
      b: seated("lounge", { left: "full", at: now - 1000 }),
      c: seated("stacks", { left: "few", at: now - SPACE_KEEPS_MS - 1 }),
      d: seated("quiet-pod", { left: "<b>", at: now }),
      e: seated("window-row", { left: "full", at: "soon" }),
      f: seated("center-table", { left: "full", at: now + 9_000_000 }),
    },
    DEFAULT_PLAN
  );
  assert.equal(people.length, 6);
  assert.deepEqual(spacesNow(people, now), { lounge: { left: "full", at: now - 1000 } });
});

test("the best spot skips a full zone while another one suits", () => {
  const readings = Object.fromEntries(
    [
      ["quiet-pod", "Quiet", 32],
      ["window-row", "Murmur", 50],
      ["lounge", "Loud", 70],
      ["corner-booth", "Loud", 74],
    ].map(([zoneId, state, dbLevel]) => [
      zoneId,
      { zoneId, state, dbLevel, speechEnergy: 0.1, timestamp: 0 },
    ])
  ) as ZoneReadings;
  const full = (id: string) => ({ [id]: { left: "full" as const, at: 0 } });
  const spot = (intent: "focus" | "talk", spaces = {}) =>
    bestSpot(DEFAULT_PLAN, readings, intent, undefined, {}, spaces)?.id;
  assert.equal(spot("focus"), "quiet-pod");
  assert.equal(spot("focus", full("quiet-pod")), "window-row");
  assert.equal(spot("focus", { ...full("quiet-pod"), ...full("window-row") }), "quiet-pod");
  assert.equal(spot("talk"), "lounge");
  assert.equal(spot("talk", full("lounge")), "corner-booth");
});

test("people at one zone who share a timer are counted without this page", () => {
  const now = 1_800_000_000_000;
  const timer = { startedAt: now - 10 * MINUTE_MS, focus: 25, rest: 5, count: 4 };
  const people = parsePeople(
    {
      me: [{ zoneId: "lounge", timer }],
      a: [{ zoneId: "lounge", timer }],
      b: [{ zoneId: "lounge", timer: { ...timer, startedAt: now - 60_000 } }],
      c: [{ zoneId: "lounge", timer }],
      d: [{ zoneId: "stacks", timer }],
      e: [{ zoneId: "lounge", timer: { ...timer, focus: 9000 } }],
      f: [{ zoneId: "stacks", timer: { ...timer, startedAt: now - 900 * MINUTE_MS } }],
    },
    DEFAULT_PLAN
  );
  assert.deepEqual(groupAt(people, "lounge", "me", now), { timer, people: 2 });
  assert.equal(groupAt(people, "stacks", "d", now), null);
  assert.equal(people.find(({ id }) => id === "e")?.timer, undefined);
});

test("a timer counts study minutes without breaks and only from when you joined", () => {
  const start = 1_800_000_000_000;
  const at = (minutes: number) => start + minutes * MINUTE_MS;
  const pace = { startedAt: start, focus: 25, rest: 5, count: 4 };
  const mine: Session = { ...pace, zoneId: "stacks", from: start, logged: 0 };
  assert.equal(phaseAt(mine, at(10))?.kind, "focus");
  assert.equal(phaseAt(mine, at(27))?.kind, "rest");
  assert.equal(phaseAt(mine, at(115)), null);
  assert.equal(finished(mine, at(24)).over, 0);
  assert.deepEqual(finished(mine, at(56)).rounds.map(minutesIn), [25, 25]);
  assert.deepEqual(finished({ ...mine, logged: 1 }, at(56)).rounds.map(minutesIn), [25]);
  const joined: Session = { ...mine, from: at(40), logged: 1 };
  assert.deepEqual(finished(joined, at(56)).rounds.map(minutesIn), [15]);
  assert.deepEqual(stretches(mine, at(32)).slice(0, 2).map(minutesIn), [25, 2]);
  assert.deepEqual(parseSession(JSON.stringify(joined)), joined);
  assert.deepEqual(parseSession(JSON.stringify({ zoneId: "a", startedAt: 5, minutes: 50 })), {
    ...{ startedAt: 5, focus: 50, rest: 5, count: 1 },
    ...{ zoneId: "a", from: 5, logged: 0 },
  });
  assert.equal(parseSession("{}"), null);
  assert.equal(parseSession("nope"), null);
});

test("the sample room shows every state at any hour and calms down when asked", () => {
  for (let hour = 0; hour < 48; hour += 1) {
    const now = 1_800_000_000_000 + hour * 47 * MINUTE_MS;
    const readings = sampleReadings(now, new Map());
    assert.ok(readings.every((reading) => parseReading(reading, DEFAULT_PLAN)));
    assert.deepEqual([...new Set(readings.map(({ state }) => state))].toSorted(), [
      "Loud",
      "Murmur",
      "Quiet",
    ]);
    const live = Object.fromEntries(readings.map((reading) => [reading.zoneId, reading]));
    const { recent, week } = sampleHistory(now);
    assert.ok(week.length > 0);
    assert.deepEqual(Object.keys(earlierReadings(DEFAULT_PLAN, live, recent, now)), ["stacks"]);
    assert.deepEqual(stoppedPhones(DEFAULT_PLAN, live, recent, now), []);
    const people = parsePeople(samplePeople(now), DEFAULT_PLAN);
    assert.equal(people.length, 10);
    assert.equal(spacesNow(people, now).lounge?.left, "full");
  }
  const now = 1_800_000_000_000;
  const asked = sampleReadings(now, new Map([["lounge", now - 1000]]));
  assert.equal(asked.find(({ zoneId }) => zoneId === "lounge")?.state, "Quiet");
  assert.ok(studyWeek(sampleLog(now).map((entry) => ({ ...entry, room: "Sample" })), now).best);
  assert.equal(isRoomCode("Sample"), false);
});
