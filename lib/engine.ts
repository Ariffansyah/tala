import type { Snapshot } from "./classifier.ts";
import { loudnessMeter } from "./loudness.ts";
import { Signal } from "./signal.ts";
import { startTicker } from "./ticker.ts";

export type Engine = {
  signal: Signal;
  microphone: string;
  stop: () => void;
};

const FFT_SIZE = 2048;
const TICK_MS = 50;
const SNAPSHOT_MS = 250;
const DBFS_TO_ROOM_DB = 105;
const NO_SOUND = 1e-11;

const toRoomDb = (power: number) =>
  power < NO_SOUND ? 0 : 10 * Math.log10(power) + DBFS_TO_ROOM_DB;

async function openMicrophone() {
  if (!navigator.mediaDevices?.getUserMedia)
    throw new DOMException("The microphone needs a secure address", "SecurityError");
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
}

export async function startEngine(
  trim: number,
  onSnapshot: (snapshot: Snapshot) => void,
  onLost: () => void
): Promise<Engine> {
  const context = new AudioContext();
  let stream: MediaStream | undefined;
  const release = () => {
    stream?.getTracks().forEach((track) => track.stop());
    void context.close();
  };
  try {
    stream = await openMicrophone();
    await context.resume();
  } catch (error) {
    release();
    throw error;
  }

  const [track] = stream.getAudioTracks();
  track.addEventListener("ended", onLost);
  const analyser = new AnalyserNode(context, { fftSize: FFT_SIZE, smoothingTimeConstant: 0 });
  const silent = new GainNode(context, { gain: 0 });
  context.createMediaStreamSource(stream).connect(analyser);
  analyser.connect(silent).connect(context.destination);

  const spectrum = new Float32Array(analyser.frequencyBinCount);
  const measure = loudnessMeter(context.sampleRate / FFT_SIZE, spectrum.length);
  const signal = new Signal();
  signal.trim = trim;
  const startedAt = context.currentTime;
  let lastSnapshot = 0;

  const stopTicker = startTicker(TICK_MS, () => {
    if (context.state !== "running") {
      void context.resume().catch(() => {});
      return;
    }
    if (context.currentTime - startedAt < 0.2) return;

    analyser.getFloatFrequencyData(spectrum);
    const { total, band } = measure(spectrum);
    const t = performance.now();
    const snapshot = signal.push({ t, db: toRoomDb(total), bandDb: toRoomDb(band) });

    if (snapshot && t - lastSnapshot >= SNAPSHOT_MS) {
      lastSnapshot = t;
      onSnapshot(snapshot);
    }
  });

  return {
    signal,
    microphone: track.label,
    stop() {
      stopTicker();
      release();
    },
  };
}
