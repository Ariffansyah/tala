"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SUSTAINED_MS, WINDOW_MS } from "@/lib/classifier";
import { EMIT_MS, readingFrom, type Reading } from "@/lib/readings";
import { useAcoustics } from "@/lib/useAcoustics";
import { useMadeUpSound } from "@/lib/useMadeUpSound";
import { ExampleDay } from "./ExampleDay";
import { Lead } from "./Lead";
import { LogoMark } from "./Logo";
import { MicSetup } from "./MicSetup";
import { PaperArt } from "./PaperArt";
import { RoomForm } from "./RoomForm";
import { ScreenDemo } from "./ScreenDemo";
import { SiteFooter } from "./Shell";
import { StateMark } from "./StateMark";
import { Trace } from "./Trace";
import { YourRooms } from "./YourRooms";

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
  [
    "seat",
    "I need a seat.",
    "See the calmest one, skip what is full, and join people at your table who already run a timer.",
  ],
  ["phone", "I have a spare phone.", "Leave it on a table. It measures that spot while you study."],
  [
    "owner",
    "I look after the room.",
    "Draw the plan, set the rules, and put the room screen on a projector.",
  ],
] as const;

export function Landing() {
  const [composed, setComposed] = useState<{ reading: Reading; listening: boolean } | null>(null);
  const composedAt = useRef(-Infinity);
  const mic = useAcoustics(() => {});
  const listening = mic.status === "live";
  const madeUp = useMadeUpSound(!listening);
  const signal = listening ? mic.engine?.signal : madeUp.signal;
  const snapshot = listening ? mic.snapshot : madeUp.snapshot;
  const heard = snapshot && !snapshot.silent ? snapshot : null;

  useEffect(() => {
    if (!heard || performance.now() - composedAt.current < EMIT_MS) return;
    composedAt.current = performance.now();
    setComposed({ reading: readingFrom(HERE, heard), listening });
  }, [heard, listening]);
  const message = composed?.listening === listening ? composed.reading : null;

  const guide =
    mic.problem ??
    (mic.status === "starting"
      ? "Waiting for the microphone. If the browser asks, choose Allow."
      : listening && mic.silent
        ? "No sound is arriving. Check that the microphone is not muted."
        : listening
          ? "This is your room now. Clap once, then talk for ten seconds."
          : "An invented room, measured by the same code that listens in a real one. Talking lasts ten seconds.");

  return (
    <div className="flex min-h-dvh flex-col">
      <main>
        <div className="hero">
          <div className="hero-art">
            <PaperArt touch />
          </div>
          <header className="site-bar">
            <span className="tag title text-xl min-[60rem]:hidden!">
              <LogoMark className="h-6" />
              Tala
            </span>
            <nav aria-label="Main" className="ml-auto">
              <Link href="/guide" className="tag">
                How to use
              </Link>
            </nav>
          </header>
          <div className="hero-sheet">
            <LogoMark className="mb-7 hidden h-14 self-start min-[60rem]:block" />
            <h1 className="title mb-6 max-w-[21ch] text-[clamp(1.875rem,8.2vw,2.5rem)] leading-[1.1] text-balance short:mb-4 short:max-w-none short:text-2xl min-[60rem]:mb-9 min-[60rem]:text-[clamp(2.5rem,3.7vw,3.75rem)]">
              Tala shows you which tables are quiet before you pick one.
            </h1>
            <div className="max-w-[32rem]">
              <YourRooms />
              <RoomForm />
            </div>
          </div>
          <ExampleDay />
        </div>

        <section className="bg-surface min-[60rem]:bg-paper">
          <div className="wide grid gap-x-16 gap-y-8 lg:grid-cols-[2fr_3fr] lg:items-center">
            <div>
              <Lead title="A dropped bottle is not a conversation.">
                A sound has to fill {SUSTAINED_MS / 1000} of the last {WINDOW_MS / 1000} seconds
                before the map moves. A clap or a cough never does. Talking does, pauses included.
              </Lead>
              <div className="mt-7 flex flex-wrap items-center gap-2">
                {!listening && (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary btn-big"
                      onClick={() => madeUp.play("bottle")}
                    >
                      Drop a bottle
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-big"
                      onClick={() => madeUp.play("talk")}
                    >
                      Start talking
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className={listening ? "btn btn-big" : "link min-h-11 sm:px-2"}
                  disabled={mic.status === "starting"}
                  onClick={() => (listening ? mic.stop() : void mic.start())}
                >
                  {listening ? "Stop listening" : "Use my microphone"}
                </button>
              </div>
              <p role="status" className="mt-3 max-w-[60ch] text-sm text-muted">
                {guide}
              </p>
              {listening && (
                <div className="mt-6 max-w-lg">
                  <MicSetup mic={mic} />
                </div>
              )}
            </div>

            <div>
              <Trace signalOf={() => signal} className="h-52 sm:h-80" />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 text-sm text-muted">
                <span className="flex flex-wrap gap-x-6 gap-y-1">
                  <span className="flex items-center gap-2">
                    <span className="h-0.5 w-6 bg-ink" /> What the microphone hears
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="size-4 rounded-[4px] bg-[#66bbba]" /> What the map shows
                  </span>
                  <span>The last 20 seconds</span>
                </span>
                <span className="flex items-center gap-2 text-base text-ink" role="status">
                  {heard && (
                    <>
                      <StateMark state={heard.state} className="size-4" />
                      <span className="font-bold">{heard.state}</span>
                      {heard.spikesRejected} {heard.spikesRejected === 1 ? "spike" : "spikes"}{" "}
                      ignored
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="wide min-[60rem]:pt-0!">
          <ScreenDemo />
          <Lead title="Nobody has to shush anyone." className="mt-7 sm:mt-9">
            Put this screen on a projector or an old tablet. After 20 seconds of chatter the
            hills grow and warm where the noise is. Anyone can send a nudge, and nobody sees who did.
          </Lead>
        </section>

        <section className="bg-surface">
          <div className="wide">
            <Lead title="The sound stays on the phone.">
              The browser reads the level 20 times a second and throws the sound away. In a
              room, the phone sends these five values every two seconds. No recording is made, so
              there is none to leak.
            </Lead>
            <table className="mt-8 w-full text-left">
              <caption className="pb-3 text-left text-sm text-muted">
                {listening
                  ? "The whole message, as this device would send it now"
                  : "The whole message, filled in from the invented room above"}
              </caption>
              <tbody>
                {(Object.keys(FIELDS) as (keyof Reading)[]).map((field) => (
                  <tr key={field} className="border-t border-line align-baseline last:border-b">
                    <th scope="row" className="py-3.5 pr-4 font-mono text-sm font-normal">
                      {field}
                    </th>
                    <td className="title py-3.5 pr-4 text-lg tracking-normal">
                      {message ? message[field] : "…"}
                    </td>
                    <td className="py-3.5 text-sm text-muted max-md:hidden">{FIELDS[field]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="wide">
          <h2 className="sr-only">Where to start</h2>
          <ul>
            {ROLES.map(([part, title, text]) => (
              <li key={part} className="border-t border-line last:border-b">
                <Link
                  href={`/guide#${part}`}
                  className="lead group block max-w-none! py-5 active:text-muted"
                >
                  <span className="decoration-2 underline-offset-4 group-hover:underline">
                    {title}
                  </span>{" "}
                  <span>{text}</span>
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
