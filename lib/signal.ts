import { Classifier, speechFromBandDb, type Frame, type Snapshot } from "./classifier.ts";

export type TracePoint = { t: number; live: number; held: number };

export const TRACE_MS = 20_000;

const dropBefore = (times: number[], oldest: number) => {
  while (times.length > 0 && times[0] < oldest) times.shift();
};

export class Signal {
  trim = 0;
  latest: Snapshot | null = null;
  readonly trace: TracePoint[] = [];
  readonly spikes: number[] = [];
  readonly bursts: number[] = [];
  private readonly classifier = new Classifier();

  push(frame: Frame): Snapshot | null {
    const before = this.latest;
    const snapshot = this.classifier.push(frame, this.trim);
    if (!snapshot) return null;
    if (snapshot.burstAt !== null && snapshot.burstAt !== before?.burstAt)
      this.bursts.push(snapshot.burstAt);
    if (snapshot.lastSpikeAt !== null && snapshot.lastSpikeAt !== before?.lastSpikeAt)
      this.spikes.push(snapshot.lastSpikeAt);

    this.trace.push({
      t: frame.t,
      live: speechFromBandDb(frame.bandDb + this.trim),
      held: snapshot.speechEnergy,
    });
    const oldest = frame.t - TRACE_MS;
    while (this.trace[0].t < oldest) this.trace.shift();
    dropBefore(this.spikes, oldest);
    dropBefore(this.bursts, oldest);

    this.latest = snapshot;
    return snapshot;
  }
}
