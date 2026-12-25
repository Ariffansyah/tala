export type RoomState = "Quiet" | "Murmur" | "Loud";

export type Frame = { t: number; db: number; bandDb: number };

export type Snapshot = {
  dbLevel: number;
  backgroundDb: number;
  speechEnergy: number;
  state: RoomState;
  silent: boolean;
  checking: boolean;
  spikesRejected: number;
  burstAt: number | null;
  lastSpikeAt: number | null;
};

export const MURMUR_AT = 0.35;
export const LOUD_AT = 0.65;
export const WINDOW_MS = 15_000;
export const SUSTAINED_MS = 3000;

const HYSTERESIS = 0.07;
const SETTLE_MS = 1000;
const NO_SIGNAL_DB = 1;
const MAX_DB = 130;
const SMOOTHING_MS = 2000;
const BACKGROUND_SHARE = 0.85;
const STEADY_LEFT = 0.06;
const SPIKE_RISE_DB = 20;
const SPIKE_CLEAR_MS = 1500;
const MOVED_DB = 2;

const SPEECH_FLOOR_DB = 30;
const SPEECH_RANGE_DB = 40;

export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

export const speechFromBandDb = (bandDb: number) =>
  clamp((bandDb - SPEECH_FLOOR_DB) / SPEECH_RANGE_DB, 0, 1);

export function stateOf(speech: number): RoomState {
  if (speech >= LOUD_AT) return "Loud";
  return speech >= MURMUR_AT ? "Murmur" : "Quiet";
}

export function nextState(current: RoomState, speech: number): RoomState {
  const loudAt = current === "Loud" ? LOUD_AT - HYSTERESIS : LOUD_AT;
  const murmurAt = current === "Quiet" ? MURMUR_AT : MURMUR_AT - HYSTERESIS;
  if (speech >= loudAt) return "Loud";
  return speech >= murmurAt ? "Murmur" : "Quiet";
}

const loudestFirst = (values: number[]) => values.toSorted((a, b) => b - a);

const withoutSteady = (loudDb: number, steadyDb: number) =>
  loudDb + 10 * Math.log10(Math.max(1 - 10 ** ((steadyDb - loudDb) / 10), STEADY_LEFT));

export class Classifier {
  private frames: Frame[] = [];
  private level: { db: number; bandDb: number } | null = null;
  private state: RoomState = "Quiet";
  private burst: { start: number; last: number; levelBefore: number } | null = null;
  private lastSpikeAt: number | null = null;
  private rejected = 0;
  private heardAt = -Infinity;

  push(frame: Frame, trim = 0): Snapshot | null {
    const dead = frame.t - this.heardAt >= SUSTAINED_MS;
    if (frame.db >= NO_SIGNAL_DB) {
      // A muted microphone gives zeros, and in the window they would read as a very quiet room.
      if (dead) {
        this.frames = [];
        this.level = null;
        this.burst = null;
      }
      this.heardAt = frame.t;
    }
    const elapsed = frame.t - (this.frames.at(-1)?.t ?? frame.t);
    this.frames.push(frame);
    while (this.frames[0].t < frame.t - WINDOW_MS) this.frames.shift();

    const { length } = this.frames;
    const span = frame.t - this.frames[0].t;
    const sustained = Math.min(length - 1, Math.floor((length * SUSTAINED_MS) / span));
    const background = Math.floor((length - 1) * BACKGROUND_SHARE);
    const levels = loudestFirst(this.frames.map((f) => f.db));
    const bands = loudestFirst(this.frames.map((f) => f.bandDb));
    const db = levels[sustained];
    const bandDb = withoutSteady(bands[sustained], bands[background]);

    const blend = span < SUSTAINED_MS ? 1 : 1 - Math.exp(-elapsed / SMOOTHING_MS);
    this.level = this.level
      ? {
          db: this.level.db + (db - this.level.db) * blend,
          bandDb: this.level.bandDb + (bandDb - this.level.bandDb) * blend,
        }
      : { db, bandDb };
    if (span < SETTLE_MS) return null;
    this.trackBurst(frame, db);

    const speechEnergy = speechFromBandDb(this.level.bandDb + trim);
    this.state = nextState(this.state, speechEnergy);

    return {
      dbLevel: clamp(this.level.db + trim, 0, MAX_DB),
      backgroundDb: levels[background] + trim,
      speechEnergy,
      state: this.state,
      silent: this.level.db < NO_SIGNAL_DB || (dead && frame.db < NO_SIGNAL_DB),
      checking: this.burst !== null,
      spikesRejected: this.rejected,
      burstAt: this.burst?.start ?? null,
      lastSpikeAt: this.lastSpikeAt,
    };
  }

  private trackBurst(frame: Frame, sustainedDb: number) {
    if (frame.db > sustainedDb + SPIKE_RISE_DB) {
      this.burst ??= { start: frame.t, last: frame.t, levelBefore: sustainedDb };
      this.burst.last = frame.t;
      return;
    }
    if (!this.burst || frame.t - this.burst.last < SPIKE_CLEAR_MS) return;
    if (sustainedDb < this.burst.levelBefore + MOVED_DB) {
      this.rejected += 1;
      this.lastSpikeAt = this.burst.start;
    }
    this.burst = null;
  }
}
