"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { clockTime, countdown, minutesText } from "@/lib/clock";
import type { Plan } from "@/lib/plan";
import { bestSpot } from "@/lib/readings";
import { periodText, rulesNow, type Period } from "@/lib/rules";
import { MOOD } from "@/lib/tone";
import { useNow } from "@/lib/useNow";
import { usePhoneOrigin } from "@/lib/useOrigin";
import { useRoom } from "@/lib/useRoom";
import { useRoomScreen } from "@/lib/useRoomScreen";
import { useWakeLock } from "@/lib/useWakeLock";
import { DisplayToggles } from "./DisplayToggles";
import { Horizon } from "./Horizon";
import { LogoMark } from "./Logo";
import { QrCode } from "./QrCode";
import { BackLink } from "./Shell";
import { StateMark } from "./StateMark";

const subscribeFullscreen = (notify: () => void) => {
  document.addEventListener("fullscreenchange", notify);
  return () => document.removeEventListener("fullscreenchange", notify);
};

const STREAK_FROM = 2;

function Countdown({ period, now }: { period: Period; now: number }) {
  if (period.kind === "silent") return null;
  return (
    <p className="shrink-0 sm:text-right">
      <span className="block title text-[clamp(2.125rem,10.5vmin,9rem)] leading-[0.96] tabular-nums">
        {countdown(period.endsAt - now)}
      </span>
      <span className="mt-[1vh] block text-lg text-muted sm:text-[clamp(1rem,2.6vmin,2rem)]">
        {period.kind === "rest"
          ? "left of the break"
          : `of quiet in round ${period.round} of ${period.count}`}
      </span>
    </p>
  );
}

export function Kiosk({ code, plan: serverPlan }: { code: string; plan: Plan }) {
  const link = useRoom(code, serverPlan);
  const now = useNow(1000);
  const { plan, period } = useMemo(() => rulesNow(link.plan, now), [link.plan, now]);
  const room = { ...link, plan, period };
  const { headline, mood, warmth, calmMinutes, levelOf, nudgedAt } = useRoomScreen(room);
  const [heldBest, setHeldBest] = useState<string>();
  const origin = usePhoneOrigin();
  const fullscreen = useSyncExternalStore(
    subscribeFullscreen,
    () => (document.fullscreenElement ? "on" : document.fullscreenEnabled ? "off" : "unsupported"),
    () => "on"
  );
  useWakeLock(true);

  const { readings } = room;
  const best = bestSpot(plan, readings, "focus", heldBest);
  if (best?.id !== heldBest) setHeldBest(best?.id);
  const bestReading = best && readings[best.id];
  const lines = [
    plan.notice,
    period && periodText(period),
    calmMinutes >= STREAK_FROM && nudgedAt === null && `Calm for ${minutesText(calmMinutes)}.`,
  ].filter((line) => typeof line === "string");

  return (
    <main className={`flex min-h-dvh flex-col overflow-x-clip ${mood ? MOOD[mood] : ""}`}>
      <div className="flex min-h-11 flex-wrap items-center gap-x-6 px-5 pt-3 sm:px-[4vw] sm:pt-[3vh]">
        <p className="mr-auto flex items-center gap-[0.5em] text-lg sm:text-[clamp(1.25rem,2.6vmin,2rem)]">
          <LogoMark className="h-[1.3em]" />
          {code}
          {room.connection === "offline" && (
            <span className="ml-3 font-sans text-muted">Reconnecting</span>
          )}
        </p>
        {fullscreen !== "on" && (
          <div className="flex flex-wrap items-center gap-x-5 text-sm order-first max-md:w-full">
            <BackLink href={`/room/${code}`} to="Map" />
            {fullscreen === "off" && (
              <button
                type="button"
                className="link min-h-11"
                onClick={() => void document.documentElement.requestFullscreen().catch(() => {})}
              >
                Full screen
              </button>
            )}
            <DisplayToggles />
          </div>
        )}
        <p className="title text-lg whitespace-nowrap tabular-nums sm:text-[clamp(1.25rem,2.6vmin,2rem)]">
          {now > 0 && clockTime(now)}
        </p>
      </div>

      <div className="flex flex-col justify-between gap-x-[4vw] gap-y-6 px-5 pt-[5vh] sm:px-[4vw] landscape:flex-row">
        <div>
          <h1
            aria-live="polite"
            data-warmth={warmth.toFixed(2)}
            className="max-w-[18ch] text-[clamp(2.125rem,10.5vmin,9rem)] leading-[0.96] title"
          >
            {headline}
          </h1>
          {lines.length > 0 && (
            <div className="mt-[2.5vh] grid max-w-[46ch] gap-1 text-lg leading-snug text-muted sm:text-[clamp(1.125rem,3vmin,2.5rem)]">
              {lines.map((line) => (
                <p key={line} className={line === plan.notice ? "text-ink" : ""}>
                  {line}
                </p>
              ))}
            </div>
          )}
        </div>
        {period && <Countdown period={period} now={now} />}
      </div>

      <div className="relative min-h-24 flex-1">
        <Horizon
          ids={plan.zones.map((zone) => zone.id)}
          levelOf={levelOf}
          nudgedAt={nudgedAt}
        />
      </div>
      <ul
        className="grid py-3 text-center text-xs text-muted sm:text-[clamp(0.875rem,1.9vmin,1.5rem)]"
        style={{ gridTemplateColumns: `repeat(${plan.zones.length}, minmax(0, 1fr))` }}
      >
        {plan.zones.map((zone) => (
          <li key={zone.id} className="px-1">
            {zone.name}
          </li>
        ))}
      </ul>

      <div className="flex items-end justify-between gap-8 px-5 pt-[2vh] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-[4vw] sm:pb-[4vh]">
        {best && bestReading ? (
          <p className="text-2xl leading-tight title sm:text-[clamp(2rem,5vmin,4rem)]">
            <span className="block text-muted">Best spot right now</span>
            <span className="flex flex-wrap items-center gap-x-[0.4em]">
              {best.name}
              <StateMark state={bestReading.state} className="size-[0.6em]" />
              <span className="text-[0.7em] font-normal whitespace-nowrap tabular-nums">
                {Math.round(bestReading.dbLevel)} dB
              </span>
            </span>
          </p>
        ) : (
          <p className="max-w-[30ch] text-xl text-muted">
            Open the room on a phone, tap a zone, and choose Listen from here.
          </p>
        )}
        {origin && (
          <div className="flex shrink-0 items-end gap-4">
            <p className="hidden max-w-[22ch] text-right text-balance text-muted sm:block sm:text-[clamp(0.875rem,1.9vmin,1.5rem)]">
              Scan for the live map, or to ask for quiet without a name
            </p>
            <QrCode
              text={`${origin}/room/${code}`}
              label={`QR code for the room ${code}`}
              className="size-20 sm:size-[clamp(6rem,14vmin,12rem)]"
            />
          </div>
        )}
      </div>
    </main>
  );
}
