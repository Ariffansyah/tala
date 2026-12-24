"use client";

import { useEffect, useRef, useState } from "react";
import { MASK_SOUND, startMask, type FocusMask, type MaskSound } from "./mask";
import { store, useStored } from "./stored";

const START_VOLUME = 0.7;
const SOUND_KEY = "tala-mask-sound";

const isSound = (value: string | null): value is MaskSound =>
  value !== null && Object.hasOwn(MASK_SOUND, value);

export function useMask(speech: number) {
  const mask = useRef<FocusMask | null>(null);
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

  const stop = () => {
    mask.current?.stop();
    mask.current = null;
    setOn(false);
  };

  const start = (next: MaskSound = sound) => {
    mask.current?.stop();
    mask.current = startMask(volume, next);
    mask.current.follow(speech);
    store(SOUND_KEY, next);
    setOn(true);
  };

  return {
    on,
    sound,
    volume,
    start,
    stop,
    pick: (next: string) => {
      if (!isSound(next)) return;
      if (on) start(next);
      else store(SOUND_KEY, next);
    },
    setVolume: (next: number) => {
      setVolume(next);
      mask.current?.setVolume(next);
    },
  };
}

export type Mask = ReturnType<typeof useMask>;
