"use client";

import { useEffect, useState } from "react";
import { LOUD_AT, MURMUR_AT, stateOf } from "@/lib/classifier";
import { hourLabel, MINUTE_MS, minutesText } from "@/lib/clock";
import {
  byHour,
  calmMinutes,
  ENOUGH_MINUTES,
  RECENT_MINUTES,
  trendOf,
  type History,
} from "@/lib/history";
import { RULE, type Zone } from "@/lib/plan";
import type { Reading } from "@/lib/readings";
import { FILL, MOOD } from "@/lib/tone";
import { CALM_MINUTES, type QuietAlert } from "@/lib/useQuietAlert";
import type { Room } from "@/lib/useRoom";
import type { Sensor } from "@/lib/useSensor";
import { minutesSince } from "./FloorPlan";
import { MicSetup } from "./MicSetup";
import { StateMark } from "./StateMark";
import { Trace } from "./Trace";

function Meter({ reading }: { reading: Reading }) {
  const percent = Math.round(reading.speechEnergy * 100);
  return (
    <div>
      <div className="flex justify-between text-sm text-muted">
        <span>Voice band, 300 Hz to 3 kHz</span>
        <span className="text-ink tabular-nums">{percent}%</span>
      </div>
      <div className="relative mt-3 h-2.5 border-b border-edge" aria-hidden="true">
        <div
          className={`h-full rounded-r-lg transition-[width] duration-700 ease-settle ${FILL[reading.state]}`}
          style={{ width: `${percent}%` }}
        />
        {[MURMUR_AT, LOUD_AT].map((level) => (
          <span
            key={level}
            className="absolute -top-1 h-4 w-px bg-ink"
            style={{ left: `${level * 100}%` }}
          />
        ))}
      </div>
      <div className="relative mt-2 h-4 text-xs text-muted" aria-hidden="true">
        <span className="absolute" style={{ left: `${MURMUR_AT * 100}%` }}>
          Murmur
        </span>
        <span className="absolute" style={{ left: `${LOUD_AT * 100}%` }}>
          Loud
        </span>
      </div>
    </div>
  );
}

function LastHour({ history, zoneId, now }: { history: History; zoneId: string; now: number }) {
  const byAge = new Map(
    history.recent
      .filter((minute) => minute.zoneId === zoneId)
      .map((minute) => [Math.floor((now - minute.at) / MINUTE_MS), minute])
  );
  const quiet = [...byAge.values()].filter((m) => stateOf(m.speechEnergy) === "Quiet").length;
  if (byAge.size === 0)
    return <p className="text-sm text-muted">No readings from the last hour yet.</p>;
  return (
    <figure>
      <figcaption className="text-sm text-muted">
        Quiet for {quiet} of {byAge.size} measured {byAge.size === 1 ? "minute" : "minutes"} in the
        last hour
      </figcaption>
      <div className="mt-2 flex h-12 items-end gap-px" aria-hidden="true">
        {Array.from({ length: RECENT_MINUTES }, (_, index) => {
          const minute = byAge.get(RECENT_MINUTES - 1 - index);
          const state = minute && stateOf(minute.speechEnergy);
          return (
            <span
              key={index}
              className={`min-w-0 flex-1 ${state ? FILL[state] : "bg-line"}`}
              style={{ height: minute ? `${Math.max(8, minute.speechEnergy * 100)}%` : "2px" }}
            />
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted" aria-hidden="true">
        <span>1 hour ago</span>
        <span>Now</span>
      </div>
    </figure>
  );
}

export function stillness(reading: Reading, history: History | null, now: number) {
  if (reading.state === "Loud") return "People are talking";
  if (reading.state === "Murmur") return "A few low voices";
  const minutes = history ? calmMinutes(history.recent, reading.zoneId, now) : 0;
  if (minutes >= RECENT_MINUTES - 1) return "Quiet for the past hour";
  return minutes > 1 ? `Quiet for ${minutes} minutes` : "Quiet right now";
}

function usualText(history: History, zoneId: string, now: number) {
  const hour = new Date(now).getHours();
  const [usual] = byHour(
    history.week.filter((cell) => cell.zoneId === zoneId && cell.hour === hour)
  );
  return usual && usual.minutes >= ENOUGH_MINUTES
    ? `Usually near ${Math.round(usual.avgDb)} dB around ${hourLabel(hour)}.`
    : null;
}

function peopleText(count: number, seated: boolean) {
  const others = seated ? count - 1 : count;
  if (seated)
    return others > 0 ? `You and ${others} more checked in here.` : "You are checked in here.";
  if (others <= 0) return null;
  return `${others} ${others === 1 ? "person has" : "people have"} checked in here.`;
}

const NOTE_MS = 10_000;

export async function askForQuiet(room: Room, zoneId: string) {
  const { message, retryAfter } = await room.nudge(zoneId);
  return retryAfter > 0 && !message.startsWith("Sent")
    ? `${message} Try again in ${retryAfter}s.`
    : message;
}

async function shareSpot(code: string, zone: Zone, reading: Reading | undefined) {
  const url = `${location.origin}/room/${code}?zone=${zone.id}`;
  const text = reading
    ? `${zone.name} in ${code}: ${reading.state.toLowerCase()} right now, around ${Math.round(reading.dbLevel)} dB.`
    : `${zone.name} in ${code}`;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ text, url });
      return "Shared.";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return null;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return `Link to ${zone.name} copied.`;
  } catch {
    return "Copying was blocked. Copy the address from the browser instead.";
  }
}

type Props = {
  code: string;
  zone: Zone;
  room: Room;
  sensor: Sensor;
  earlier: Reading | undefined;
  history: History | null;
  now: number;
  seated: boolean;
  alert: QuietAlert;
  onSit: (sitting: boolean) => void;
  onShowSign: () => void;
  onClose: () => void;
};

export function ZonePanel(props: Props) {
  const { code, zone, room, sensor, earlier, history, now, seated, alert } = props;
  const { onSit, onShowSign, onClose } = props;
  const [note, setNote] = useState<{ zoneId: string; text: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const reading = room.readings[zone.id];
  const isSensor = sensor.zoneId === zone.id;
  const taken = reading !== undefined && !isSensor;
  const signal = isSensor ? sensor.engine?.signal : undefined;
  const spikes = sensor.snapshot?.spikesRejected ?? 0;
  const people = peopleText(room.seats[zone.id] ?? 0, seated);
  const watching = alert.watched === zone.id;
  const noisy = taken && reading.state !== "Quiet";
  const trend = reading && history && trendOf(history.recent, zone.id, now);
  const usual = history && now > 0 && usualText(history, zone.id, now);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note]);

  const say = (text: string | null) => setNote(text ? { zoneId: zone.id, text } : null);

  const ask = async () => {
    setAsking(true);
    say(await askForQuiet(room, zone.id));
    setAsking(false);
  };

  return (
    <div className="grid gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl title">{zone.name}</h2>
          <p className="mt-1 text-muted">
            {RULE[zone.use]}
            {people && `. ${people}`}
          </p>
        </div>
        <button type="button" className="btn sm:hidden" onClick={onClose}>
          Close
        </button>
      </div>

      {reading ? (
        <div
          className={`flex items-end justify-between gap-4 rounded-lg p-4 ${MOOD[reading.state]}`}
        >
          <p>
            <span className="flex items-center gap-2 text-lg font-medium">
              <StateMark state={reading.state} className="size-4" />
              {reading.state}
            </span>
            <span className="mt-0.5 block text-sm text-muted">
              {stillness(reading, history, now)}
              {trend && `, getting ${trend}`}
            </span>
          </p>
          <p className="title text-4xl leading-none tabular-nums">
            {Math.round(reading.dbLevel)}
            <span className="ml-1 text-base text-muted">dB</span>
          </p>
        </div>
      ) : earlier && !isSensor ? (
        <div className="flex items-end justify-between gap-4 text-muted">
          <p>
            <span className="flex items-center gap-2 text-lg font-medium">
              <StateMark state={earlier.state} className="size-4" />
              {earlier.state} {minutesText(minutesSince(earlier.timestamp, now))} ago
            </span>
            <span className="mt-0.5 block text-sm">Nobody is listening here right now</span>
          </p>
          <p className="title text-4xl leading-none tabular-nums">
            {Math.round(earlier.dbLevel)}
            <span className="ml-1 text-base">dB</span>
          </p>
        </div>
      ) : (
        <p className="text-muted">
          {isSensor
            ? sensor.status === "starting"
              ? "Waiting for the microphone. If the browser asks, choose Allow."
              : "Listening. The first reading takes a moment."
            : room.connection === "live"
              ? "Nobody is listening here. Leave a phone on the table, or use this device."
              : "No reading from here until the room is connected."}
        </p>
      )}

      {usual && <p className="-mt-3 text-sm text-muted">{usual}</p>}

      {isSensor && sensor.silent && (
        <p role="alert" className="font-medium">
          No sound is arriving. Check that the microphone is not muted.
        </p>
      )}
      {sensor.problem && (
        <p role="alert" className="font-medium">
          {sensor.problem}
        </p>
      )}

      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-2">
          {isSensor ? (
            <>
              <button type="button" className="btn btn-primary" onClick={onShowSign}>
                Show table sign
              </button>
              <button type="button" className="btn" onClick={sensor.stop}>
                Stop listening
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`btn ${seated ? "" : "btn-primary"}`}
                onClick={() => onSit(!seated)}
              >
                {seated ? "Leave this seat" : "Sit here"}
              </button>
              <button
                type="button"
                className="btn"
                disabled={taken || sensor.status === "starting"}
                onClick={() => void sensor.start(zone.id)}
              >
                Listen from here
              </button>
            </>
          )}
          {noisy && (
            <>
              <button
                type="button"
                className="btn"
                aria-pressed={watching}
                onClick={() => alert.watch(watching ? null : zone.id)}
              >
                Tell me when it’s quiet
              </button>
              <button type="button" className="btn" disabled={asking} onClick={() => void ask()}>
                Ask them for quiet
              </button>
            </>
          )}
        </div>
        <p className="text-sm text-muted" role="status">
          {note?.zoneId === zone.id
            ? note.text
            : watching
              ? `Keep this page open. Tala speaks up once ${zone.name} has been quiet for ${CALM_MINUTES} minutes.`
              : noisy
                ? "Asking shows a soft pulse on the phone at that table. Nobody sees who asked."
                : taken
                  ? "Another device is already listening here."
                  : isSensor
                    ? ""
                    : "Listening sends loudness readings from this device. Sound never leaves it."}
        </p>
        <button
          type="button"
          className="link min-h-11 justify-self-start text-sm"
          onClick={async () => say(await shareSpot(code, zone, reading))}
        >
          Share this spot
        </button>
      </div>

      {reading &&
        (signal ? (
          <div>
            <Trace signalOf={() => signal} className="h-32" />
            <p className="mt-2 flex justify-between text-sm text-muted">
              <span>Last 20 seconds</span>
              <span role="status">
                {sensor.snapshot?.checking
                  ? "Checking a sudden noise"
                  : `${spikes} ${spikes === 1 ? "spike" : "spikes"} ignored`}
              </span>
            </p>
          </div>
        ) : (
          <Meter reading={reading} />
        ))}

      {isSensor && sensor.engine && <MicSetup mic={sensor} />}

      {history && <LastHour history={history} zoneId={zone.id} now={now} />}
    </div>
  );
}
