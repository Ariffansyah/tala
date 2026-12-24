import { clamp, MURMUR_AT } from "./classifier.ts";

const IDLE_GAIN = 0.06;
const FULL_GAIN = 0.42;
const RISE_S = 1.5;
const FALL_S = 4;
const LOOP_S = 12;
const SEAM_S = 1;

export const maskGain = (speech: number) =>
  IDLE_GAIN + (FULL_GAIN - IDLE_GAIN) * clamp((speech - MURMUR_AT) / (0.85 - MURMUR_AT), 0, 1);

function brownNoise(context: AudioContext) {
  const length = LOOP_S * context.sampleRate;
  const seam = SEAM_S * context.sampleRate;
  const raw = new Float32Array(length + seam);
  let last = 0;
  for (let i = 0; i < raw.length; i += 1) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    raw[i] = last * 3.5;
  }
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

export function startMask(volume: number): FocusMask {
  const context = new AudioContext();
  const source = new AudioBufferSourceNode(context, { buffer: brownNoise(context), loop: true });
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
