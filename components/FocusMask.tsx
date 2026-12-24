"use client";

import { MURMUR_AT } from "@/lib/classifier";
import { MASK_SOUND, maskGain } from "@/lib/mask";
import type { Mask } from "@/lib/useMask";
import { Choice } from "./Choice";

const SOUNDS = Object.entries(MASK_SOUND);

type Props = { mask: Mask; speech: number; follows: string; listening: boolean };

export function FocusMask({ mask, speech, follows, listening }: Props) {
  const { on, sound, volume } = mask;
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
      <button
        type="button"
        className="btn"
        aria-pressed={on}
        onClick={() => (on ? mask.stop() : mask.start())}
      >
        {on ? "Turn the mask off" : "Turn the mask on"}
      </button>
      {on && (
        <div className="grid gap-1 text-sm">
          <div className="mb-3">
            <Choice
              label="Mask sound"
              hideLabel
              value={sound}
              onChange={mask.pick}
              options={SOUNDS}
            />
          </div>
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
            onChange={(event) => mask.setVolume(Number(event.target.value))}
            className="h-11"
          />
        </div>
      )}
    </section>
  );
}
