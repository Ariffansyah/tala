import { clamp, MURMUR_AT } from "./classifier.ts";

const IDLE_GAIN = 0.06;
const FULL_GAIN = 0.42;
const RISE_S = 1.5;
const FALL_S = 4;
const LOOP_S = 12;
const SEAM_S = 1;

export const maskGain = (speech: number) =>
  IDLE_GAIN + (FULL_GAIN - IDLE_GAIN) * clamp((speech - MURMUR_AT) / (0.85 - MURMUR_AT), 0, 1);

export type MaskSound = "brown" | "pink" | "white";

export const MASK_SOUND: Record<MaskSound, string> = {
  brown: "Deep, like a far waterfall",
  pink: "Even, like steady rain",
  white: "Bright, like a fan",
};

// The gains make all three equally loud once weighted for the ear.
const NOISE: Record<MaskSound, () => (white: number) => number> = {
  brown() {
    let last = 0;
    return (white) => {
      last = (last + 0.02 * white) / 1.02;
      return last * 3.5;
    };
  },
  pink() {
    let slow = 0;
    let middle = 0;
    let fast = 0;
    return (white) => {
      slow = 0.99765 * slow + white * 0.099046;
      middle = 0.963 * middle + white * 0.2965164;
      fast = 0.57 * fast + white * 1.0526913;
      return (slow + middle + fast + white * 0.1848) * 0.088;
    };
  },
  white: () => (white) => white * 0.23,
};

function noise(context: AudioContext, sound: MaskSound) {
  const length = LOOP_S * context.sampleRate;
  const seam = SEAM_S * context.sampleRate;
  const raw = new Float32Array(length + seam);
  const next = NOISE[sound]();
  for (let i = 0; i < raw.length; i += 1) raw[i] = next(Math.random() * 2 - 1);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const output = buffer.getChannelData(0);
  output.set(raw.subarray(0, length));
  for (let i = 0; i < seam; i += 1) {
    const mix = (i / seam) * (Math.PI / 2);
    output[i] = raw[i] * Math.sin(mix) + raw[length + i] * Math.cos(mix);
  }
  return buffer;
}

export type FocusMask = {
  follow: (speech: number) => void;
  setVolume: (volume: number) => void;
  stop: () => void;
};

export function startMask(volume: number, sound: MaskSound): FocusMask {
  const context = new AudioContext();
  const source = new AudioBufferSourceNode(context, { buffer: noise(context, sound), loop: true });
  const gain = new GainNode(context, { gain: 0 });
  const output = new GainNode(context, { gain: volume });
  source.connect(gain).connect(output).connect(context.destination);
  source.start();
  let target = 0;
  return {
    follow(speech) {
      const next = maskGain(speech);
      if (Math.abs(next - target) < 0.005) return;
      gain.gain.setTargetAtTime(next, context.currentTime, next > target ? RISE_S : FALL_S);
      target = next;
    },
    setVolume(next) {
      output.gain.setTargetAtTime(next, context.currentTime, 0.1);
    },
    stop() {
      gain.gain.setTargetAtTime(0, context.currentTime, 0.1);
      setTimeout(() => void context.close(), 500);
    },
  };
}
