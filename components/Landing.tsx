"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { SUSTAINED_MS, WINDOW_MS } from "@/lib/classifier";
import { DEFAULT_PLAN } from "@/lib/plan";
import { EMIT_MS, readingFrom, type Reading } from "@/lib/readings";
import { heardLevel } from "@/lib/terrain";
import { MOOD } from "@/lib/tone";
import { useAcoustics } from "@/lib/useAcoustics";
import { useRoomScreen } from "@/lib/useRoomScreen";
import { Horizon } from "./Horizon";
import { MicSetup } from "./MicSetup";
import { flagStyle, Model, MODEL_RATIO } from "./Model";
import { RoomForm } from "./RoomForm";
import { SiteFooter, SiteHeader } from "./Shell";
import { StateMark } from "./StateMark";
import { Trace } from "./Trace";
import { YourRooms } from "./YourRooms";

const PLAN = DEFAULT_PLAN;
const ZONE_IDS = PLAN.zones.map((zone) => zone.id);
const HERE = "center-table";

const FIELDS: Record<keyof Reading, string> = {
  zoneId: "Which spot on the plan",
  dbLevel: "Loudness in decibels, the way a sound meter weighs it",
  speechEnergy:
    "How strong the sound is between 300 Hz and 3 kHz, where voices are, without steady noise such as a fan",
  state: "Quiet, Murmur or Loud",
  timestamp: "When it was measured",
};

const ROLES = [
  ["seat", "I need a seat", "Open the room, read the best spot, and see when it is usually quiet."],
  ["phone", "I have a spare phone", "Leave it on a table. It measures that zone while you study."],
  ["owner", "I look after the room", "Draw the plan, set the rules, and put the room screen on a projector."],
] as const;

export function Landing() {
  const [message, setMessage] = useState<Reading | null>(null);
  const composedAt = useRef(-Infinity);
  const flags = useRef<HTMLUListElement>(null);
  const mic = useAcoustics((heard) => {
    if (performance.now() - composedAt.current < EMIT_MS) return;
    composedAt.current = performance.now();
    setMessage(readingFrom(HERE, heard));
  });

  const { snapshot, silent } = mic;
  const signal = mic.engine?.signal;
  const signalOf = useCallback((id: string) => (id === HERE ? signal : undefined), [signal]);
  const levelOf = useCallback(
    (id: string) => heardLevel(signalOf(id)?.latest?.speechEnergy),
    [signalOf]
  );
  const reading = snapshot && !silent ? message : null;
  const screen = useRoomScreen({
    plan: PLAN,
    readings: reading ? { [HERE]: reading } : {},
    nudges: 0,
    settled: true,
  });

  const listenButton = (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => {
        if (mic.status !== "idle") return mic.stop();
        composedAt.current = -Infinity;
        void mic.start();
      }}
    >
      {mic.status === "idle" ? "Listen with this device" : "Stop listening"}
    </button>
  );

  const guide =
    mic.problem ??
    (mic.status === "starting"
      ? "Waiting for the microphone. If the browser asks, choose Allow."
      : mic.status === "idle"
        ? "The drawing stays flat until a microphone hears something. Nothing leaves this browser."
        : silent
          ? "No sound is arriving. Check that the microphone is not muted."
          : "That hill is your room, live. Clap once, then talk for ten seconds.");

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main>
        <section className="brand sheet">
          <div className="sheet-title">
            <h1 className="text-[clamp(3rem,6.4vw,5.75rem)] leading-[0.95] title">
              See where it&rsquo;s quiet.
            </h1>
            <p className="mt-5 max-w-[34ch] text-lg leading-snug text-muted">
              Tala maps the noise in a library or lab while it happens. Spare phones listen at the
              tables. Loudness readings leave them.{" "}
              <span className="whitespace-nowrap">Sound never does.</span>
            </p>
          </div>
          <div className="sheet-form page-paper">
            <YourRooms />
            <RoomForm />
          </div>
          <div className="sheet-listen">
            {listenButton}
            <p
              role="status"
              className={`mt-3 min-h-10 max-w-[38ch] text-sm ${mic.problem || silent ? "font-medium" : "text-muted"}`}
            >
              {guide}
            </p>
          </div>
          <div className="sheet-model" style={{ aspectRatio: MODEL_RATIO }}>
            <Model plan={PLAN} levelOf={levelOf} signalOf={signalOf} flags={flags} />
            <ul ref={flags} aria-label="Zones on an example floor plan">
              {PLAN.zones.map((zone) => {
                const here = zone.id === HERE;
                return (
                  <li
                    key={zone.id}
                    data-flag={zone.id}
                    className={`flag ${here ? "" : "max-md:hidden"}`}
                    style={flagStyle(zone)}
                  >
                    <span
                      className={`flag-post flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-xs whitespace-nowrap md:text-sm ${
                        here
                          ? "border-accent bg-accent font-medium text-on-accent"
                          : "border-line bg-paper text-ink"
                      }`}
                    >
                      {here && snapshot && !silent ? (
                        <>
                          <StateMark state={snapshot.state} plain />
                          You
                          <span className="font-normal tabular-nums">
                            {Math.round(snapshot.dbLevel)}
                            <span className="sr-only"> decibels, {snapshot.state}</span>
                          </span>
                        </>
                      ) : here ? (
                        "You are here"
                      ) : (
                        zone.name
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section className="px-4 py-16 sm:px-8 sm:py-24">
          <div className="grid gap-x-12 gap-y-5 lg:grid-cols-[3fr_2fr] lg:items-end">
            <h2 className="max-w-[18ch] text-4xl leading-none title sm:text-6xl">
              A dropped bottle is not a conversation.
            </h2>
            <p className="max-w-prose text-lg text-muted">
              A sound has to fill {SUSTAINED_MS / 1000} of the last {WINDOW_MS / 1000} seconds before
              the map moves. A clap or a cough never does. A conversation does, pauses included.
            </p>
          </div>
          <div className="mt-10">
            <div className="relative">
              <Trace signalOf={() => signal} className="h-48 sm:h-64" />
              {!signal && (
                <p className="absolute inset-x-0 bottom-3 pl-14 text-center text-muted">
                  This chart draws your own microphone.
                </p>
              )}
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-x-8 gap-y-1 text-sm text-muted">
              <span>20 seconds ago</span>
              <span className="order-last flex w-full flex-wrap gap-x-6 gap-y-1 sm:order-none sm:w-auto">
                <span className="flex items-center gap-2">
                  <span className="h-px w-6 bg-muted" /> What the microphone hears
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-0.75 w-6 bg-ink" /> What the map shows
                </span>
              </span>
              <span>Now</span>
            </div>
          </div>
          <div className="mt-8 grid items-start gap-x-12 gap-y-6 lg:grid-cols-[3fr_2fr]">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {listenButton}
              <p className="flex items-center gap-2 text-lg" role="status">
                {snapshot && !silent && (
                  <>
                    <StateMark state={snapshot.state} className="size-4" />
                    {snapshot.state}, {snapshot.spikesRejected}{" "}
                    {snapshot.spikesRejected === 1 ? "spike" : "spikes"} ignored
                  </>
                )}
              </p>
            </div>
            {mic.engine && <MicSetup mic={mic} />}
          </div>
        </section>

        <section className="grid gap-x-16 gap-y-10 bg-surface px-4 py-16 sm:px-8 sm:py-24 lg:grid-cols-[2fr_3fr]">
          <div>
            <h2 className="max-w-[14ch] text-4xl leading-none title sm:text-5xl">
              The sound stays on the phone.
            </h2>
            <p className="mt-6 max-w-prose text-lg text-muted">
              An analyser in the browser reads the level 20 times a second and throws the sound
              away. In a room, the phone sends the five values on this page every two seconds. There
              is no recording to leak, because none is made.
            </p>
          </div>
          <table className="w-full self-end text-left">
            <caption className="pb-3 text-left text-sm text-muted">
              {reading
                ? "The whole message, as this device would send it now"
                : "The whole message. Yours fills in while you listen."}
            </caption>
            <tbody>
              {(Object.keys(FIELDS) as (keyof Reading)[]).map((field) => (
                <tr key={field} className="border-t border-edge/50 align-baseline last:border-b">
                  <th scope="row" className="py-3 pr-4 font-mono text-sm font-normal sm:text-base">
                    {field}
                  </th>
                  {reading && (
                    <td className="py-3 pr-4 text-sm tabular-nums sm:text-base">
                      {reading[field]}
                    </td>
                  )}
                  <td className={`py-3 text-sm text-muted ${reading ? "max-md:hidden" : ""}`}>
                    {FIELDS[field]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="px-4 py-16 sm:px-8 sm:py-24">
          <div className="grid gap-x-12 gap-y-5 lg:grid-cols-[3fr_2fr]">
            <h2 className="max-w-[16ch] text-4xl leading-none title sm:text-6xl">
              Nobody has to shush anyone.
            </h2>
            <div>
              <p className="max-w-prose text-lg text-muted">
                Put the room screen on a projector or an old tablet. It holds a thin green line
                while the room is quiet. After 20 seconds of chatter the line swells and warms where
                the noise is. Anyone can send it a nudge without giving a name.
              </p>
              <a href="#room-code" className="btn mt-6">
                Name a room for yours
              </a>
            </div>
          </div>
          <div
            className={`mt-10 overflow-hidden rounded-lg border border-edge ${screen.mood ? MOOD[screen.mood] : "bg-raised"}`}
          >
            <p
              aria-live="polite"
              className="min-h-[2.4em] max-w-[22ch] text-balance px-4 pt-4 text-3xl leading-[1.05] title sm:px-6 sm:pt-6 sm:text-5xl"
            >
              {screen.headline}
            </p>
            <div className="relative h-32 sm:h-56">
              <Horizon ids={ZONE_IDS} levelOf={screen.levelOf} signalOf={signalOf} />
            </div>
            <ul className="grid grid-cols-6 py-3 text-center text-xs text-muted sm:text-sm">
              {PLAN.zones.map((zone) => (
                <li key={zone.id} className="px-1">
                  {zone.id === HERE ? "You" : zone.name}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="grid gap-x-16 gap-y-8 brand px-4 py-16 sm:px-8 sm:py-24 lg:grid-cols-[2fr_3fr]">
          <h2 className="max-w-[14ch] text-4xl leading-none title sm:text-5xl">
            Three ways to use a room.
          </h2>
          <ul className="border-b border-line">
            {ROLES.map(([part, title, text]) => (
              <li key={part} className="border-t border-line">
                <Link href={`/guide#${part}`} className="group block py-6">
                  <span className="text-2xl title underline decoration-transparent underline-offset-4 group-hover:decoration-current">
                    {title}
                  </span>
                  <span className="mt-1 block max-w-prose text-muted">{text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
