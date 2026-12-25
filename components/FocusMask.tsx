"use client";

import { MURMUR_AT } from "@/lib/classifier";
import { MASK_SOUND, maskGain } from "@/lib/mask";
import type { Mask } from "@/lib/useMask";
import { Choice } from "./Choice";
import { Fold } from "./Fold";

const SOUNDS = Object.entries(MASK_SOUND);

type Props = { mask: Mask; speech: number; follows: string; listening: boolean };

export function FocusMask({ mask, speech, follows, listening }: Props) {
  const { on, sound, volume } = mask;
  const doing =
    speech > MURMUR_AT
      ? `Rising to cover the voices at ${follows}.`
      : `Staying low while ${follows} is calm.`;
  return (
    <Fold title="Focus mask" note={on ? doing : "A steady sound that rises when voices do."}>
      <p className="text-sm text-muted">
        {listening
          ? "Wear headphones: this device is listening too, and through speakers it would hear the mask."
          : "Best with headphones."}
      </p>
      <button
        type="button"
        className={`btn ${on ? "" : "btn-primary"}`}
        onClick={() => (on ? mask.stop() : mask.start())}
      >
        {on ? "Turn the mask off" : "Turn the mask on"}
      </button>
      {on && (
        <>
          <Choice label="Sound" value={sound} onChange={mask.pick} options={SOUNDS} />
          <div>
            <label htmlFor="mask-volume" className="flex justify-between text-sm">
              <span className="font-bold">Volume</span>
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
              className="h-11 w-full"
            />
          </div>
        </>
      )}
    </Fold>
  );
}
