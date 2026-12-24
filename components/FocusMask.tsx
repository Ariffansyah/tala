"use client";

import { useEffect, useRef, useState } from "react";
import { MURMUR_AT } from "@/lib/classifier";
import { maskGain, startMask, type FocusMask as Mask } from "@/lib/mask";

const START_VOLUME = 0.7;

type Props = { speech: number; follows: string; listening: boolean };

export function FocusMask({ speech, follows, listening }: Props) {
  const mask = useRef<Mask | null>(null);
  const [on, setOn] = useState(false);
  const [volume, setVolume] = useState(START_VOLUME);

  useEffect(() => {
    mask.current?.follow(speech);
  }, [speech, on]);

  useEffect(
    () => () => {
      mask.current?.stop();
      mask.current = null;
    },
    []
  );

  const toggle = () => {
    if (mask.current) {
      mask.current.stop();
      mask.current = null;
    } else {
      mask.current = startMask(volume);
    }
    setOn(mask.current !== null);
  };

  return (
    <section aria-labelledby="mask-title" className="grid gap-4">
      <div>
        <h2 id="mask-title" className="text-lg font-medium">
          Focus mask
        </h2>
        <p className="mt-1 text-sm text-muted">
          {on
            ? speech > MURMUR_AT
              ? `Rising to cover the voices at ${follows}.`
              : `Staying low while ${follows} is calm.`
            : `Brown noise that rises when ${follows} gets loud.`}{" "}
          {listening
            ? "Wear headphones: this device is listening too, and through speakers it would hear the mask."
            : "Best with headphones."}
        </p>
      </div>
      <button type="button" className="btn" aria-pressed={on} onClick={toggle}>
        {on ? "Turn the mask off" : "Turn the mask on"}
      </button>
      {on && (
        <div className="grid gap-1 text-sm">
          <label htmlFor="mask-volume" className="flex justify-between">
            <span>Volume</span>
            <span className="font-mono text-muted tabular-nums">
              mask at {Math.round(maskGain(speech) * 100)}%
            </span>
          </label>
          <input
            id="mask-volume"
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            value={volume}
            onChange={(event) => {
              const next = Number(event.target.value);
              setVolume(next);
              mask.current?.setVolume(next);
            }}
            className="h-11"
          />
        </div>
      )}
    </section>
  );
}
