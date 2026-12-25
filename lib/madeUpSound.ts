import type { Frame } from "./classifier.ts";

export type Noise = "bottle" | "talk";

const BOTTLE_MS = 160;
const TALK_MS = 10_000;

/** One frame of an invented quiet room, with a noise that began `since` milliseconds ago. */
export function madeUpFrame(t: number, noise: Noise | null, since: number): Frame {
  const breath = Math.sin(t / 700) * 1.5 + Math.sin(t / 230);
  const room = { t, db: 36 + breath, bandDb: 33 + breath };
  if (since < 0) return room;
  if (noise === "bottle" && since < BOTTLE_MS) return { t, db: 86, bandDb: 69 };
  if (noise === "bottle" && since < BOTTLE_MS * 4)
    return { t, db: 58 - since / 40, bandDb: 48 - since / 40 };
  if (noise !== "talk" || since >= TALK_MS) return room;
  // People pause between words, so the voice band drops now and then.
  const pausing = Math.sin(since / 310) + Math.sin(since / 127) * 0.6 < -0.55;
  const voice = 61 + Math.sin(since / 90) * 4 + breath;
  return pausing ? { t, db: 45 + breath, bandDb: 42 } : { t, db: voice + 2, bandDb: voice };
}
