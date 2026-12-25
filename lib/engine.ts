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
    // Not awaited: during a phone call this never settles, and then Stop could not reach the microphone.
    void context.resume().catch(() => {});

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
    let lastTick = -Infinity;
    let lastSnapshot = 0;

    const stopTicker = startTicker(TICK_MS, () => {
      const t = performance.now();
      // After a blocked page the late ticks arrive together and would count one instant many times.
      if (t - lastTick < TICK_MS / 2) return;
      lastTick = t;

      const frame = { t, db: 0, bandDb: 0 };
      if (context.state !== "running") {
        void context.resume().catch(() => {});
      } else {
        if (context.currentTime - startedAt < 0.2) return;
        analyser.getFloatFrequencyData(spectrum);
        const { total, band } = measure(spectrum);
        frame.db = toRoomDb(total);
        frame.bandDb = toRoomDb(band);
      }
      const snapshot = signal.push(frame);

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
  } catch (error) {
    release();
    throw error;
  }
}
