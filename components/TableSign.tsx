"use client";

import { useCallback, useEffect, useRef } from "react";
import type { RoomState } from "@/lib/classifier";
import { RULE, USE_LABEL, type Zone } from "@/lib/plan";
import { excess, WARM_AFTER_MS } from "@/lib/readings";
import { periodText, type Period } from "@/lib/rules";
import { heardLevel } from "@/lib/terrain";
import { MOOD } from "@/lib/tone";
import { useLowBattery } from "@/lib/useBattery";
import { useNudgeNotice } from "@/lib/useNudgeNotice";
import type { Sensor } from "@/lib/useSensor";
import { Horizon } from "./Horizon";

const SAYS: Record<RoomState, string> = {
  Quiet: "It’s quiet here.",
  Murmur: "Voices are starting to carry.",
  Loud: "This table is loud right now.",
};

function message(zone: Zone, { snapshot, silent }: Sensor) {
  if (silent) return "No sound is arriving.";
  if (!snapshot) return "Listening.";
  const { state } = snapshot;
  const allowed = state !== "Quiet" && excess(zone.use, state) === 0;
  return allowed ? `${RULE[zone.use]}.` : SAYS[state];
}

const buzz = () => navigator.vibrate?.([120, 90, 120]);

type Props = {
  zone: Zone;
  period: Period | null;
  sensor: Sensor;
  nudges: number;
  onClose: () => void;
};

export function TableSign({ zone, period, sensor, nudges, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { nudged, nudgedAt } = useNudgeNotice(nudges);
  const signal = sensor.engine?.signal;
  const levelOf = useCallback(() => heardLevel(signal?.latest?.speechEnergy), [signal]);
  const signalOf = useCallback(() => signal, [signal]);
  const reading = sensor.snapshot;
  const spikes = reading?.spikesRejected ?? 0;
  const battery = useLowBattery();
  const tooLoud = reading !== null && excess(zone.use, reading.state) > 0;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    if (nudged) buzz();
  }, [nudged]);

  useEffect(() => {
    if (!tooLoud) return;
    const timer = setTimeout(buzz, WARM_AFTER_MS);
    return () => clearTimeout(timer);
  }, [tooLoud]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="sign-title"
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-paper text-ink"
    >
      <div
        className={`flex h-full flex-col ${reading && !sensor.silent ? MOOD[tooLoud ? reading.state : "Quiet"] : ""}`}
      >
        <div className="flex items-start justify-between gap-4 p-5 sm:p-8">
          <p className="text-lg text-muted sm:text-xl">
            <span className="block font-medium text-ink">{zone.name}</span>
            {period ? periodText(period) : USE_LABEL[zone.use]}
            {battery !== null && (
              <span role="alert" className="mt-1 block font-medium text-ink">
                Battery at {battery}%. Plug this phone in to keep the map live.
              </span>
            )}
          </p>
          <button type="button" className="btn shrink-0" onClick={() => dialog.current?.close()}>
            Back to the map
          </button>
        </div>
        <h2
          id="sign-title"
          className="max-w-[16ch] px-5 text-[clamp(2.75rem,11vmin,7rem)] leading-[0.98] title sm:px-8"
          aria-live="polite"
        >
          {nudged ? "Someone nearby asked for a little quiet." : message(zone, sensor)}
        </h2>
        <div className="relative mt-6 min-h-24 flex-1">
          <Horizon
            ids={[zone.id]}
            levelOf={levelOf}
            signalOf={signalOf}
            easeMs={700}
            nudgedAt={nudgedAt}
          />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-8">
          <p className="max-w-[44ch] text-sm text-muted sm:text-base">
            This device measures how loud the table is. It does not record, and no sound leaves it.
          </p>
          <div className="flex items-end gap-8">
            <p className="text-sm text-muted">
              <span className="block title text-3xl leading-none text-ink tabular-nums">
                {spikes}
              </span>
              {spikes === 1 ? "spike" : "spikes"} ignored
            </p>
            <p className="text-sm text-muted">
              <span className="block title text-3xl leading-none text-ink tabular-nums">
                {reading ? Math.round(reading.dbLevel) : 0}
              </span>
              dB, approximate
            </p>
          </div>
        </div>
      </div>
    </dialog>
  );
}
