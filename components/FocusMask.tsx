"use client";

import { useEffect, useRef, useState } from "react";
import { MURMUR_AT } from "@/lib/classifier";
import {
  MASK_SOUND,
  maskGain,
  startMask,
  type FocusMask as Mask,
  type MaskSound,
} from "@/lib/mask";
import { store, useStored } from "@/lib/stored";
import { Choice } from "./Choice";

const START_VOLUME = 0.7;
const SOUND_KEY = "tala-mask-sound";
const SOUNDS = Object.entries(MASK_SOUND);

const isSound = (value: string | null): value is MaskSound =>
  value !== null && Object.hasOwn(MASK_SOUND, value);

type Props = { speech: number; follows: string; listening: boolean };

export function FocusMask({ speech, follows, listening }: Props) {
  const mask = useRef<Mask | null>(null);
  const [on, setOn] = useState(false);
  const [volume, setVolume] = useState(START_VOLUME);
  const stored = useStored(SOUND_KEY);
  const sound = isSound(stored) ? stored : "brown";

  useEffect(() => {
    mask.current?.follow(speech);
  }, [speech, on, sound]);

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
      mask.current = startMask(volume, sound);
    }
    setOn(mask.current !== null);
  };

  const pick = (next: string) => {
    if (!isSound(next)) return;
    if (mask.current) {
      mask.current.stop();
      mask.current = startMask(volume, next);
    }
    store(SOUND_KEY, next);
  };

  return (
    <section aria-labelledby="mask-title" className="grid gap-4">
      <div>
        <h2 id="mask-title" className="title text-2xl">
          Focus mask
        </h2>
        <p className="mt-1 text-sm text-muted">
          {on
            ? speech > MURMUR_AT
              ? `Rising to cover the voices at ${follows}.`
              : `Staying low while ${follows} is calm.`
            : `A steady sound that rises when ${follows} gets loud.`}{" "}
          {listening
            ? "Wear headphones: this device is listening too, and through speakers it would hear the mask."
            : "Best with headphones."}
        </p>
      </div>
      <Choice label="Mask sound" hideLabel value={sound} onChange={pick} options={SOUNDS} />
      <button type="button" className="btn" aria-pressed={on} onClick={toggle}>
        {on ? "Turn the mask off" : "Turn the mask on"}
      </button>
      {on && (
        <div className="grid gap-1 text-sm">
          <label htmlFor="mask-volume" className="flex justify-between">
            <span>Volume</span>
            <span className="text-muted tabular-nums">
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
