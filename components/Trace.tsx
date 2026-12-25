"use client";

import { clamp, LOUD_AT, MURMUR_AT, stateOf } from "@/lib/classifier";
import { TRACE_MS, type Signal } from "@/lib/signal";
import { rampFor } from "@/lib/stack";
import { readPalette, useDark } from "@/lib/theme";
import { useCanvas } from "@/lib/useCanvas";

const THRESHOLDS = [
  { level: MURMUR_AT, name: "Murmur" },
  { level: LOUD_AT, name: "Loud" },
] as const;

const SHEET_LEVELS = [
  [0, 1],
  [0.17, 2],
  [MURMUR_AT, 1],
  [0.5, 2],
  [LOUD_AT, 2],
  [0.82, 3],
] as const;

const TOP = 24;
const LABEL_GAP = 6;

type Props = { signalOf: () => Signal | undefined; className?: string };

/** The last 20 seconds: the thin line is what the microphone hears, the paper is what the map shows. */
export function Trace({ signalOf, className = "h-32" }: Props) {
  const dark = useDark();
  const canvas = useCanvas(({ context, width, height, now }) => {
    const palette = readPalette();
    const ramp = rampFor(dark);
    const signal = signalOf();
    context.clearRect(0, 0, width, height);
    const floor = height - 1;
    const yOf = (level: number) => floor - level * (floor - TOP);

    if (signal) {
      const xOf = (t: number) => width - ((now - t) / TRACE_MS) * width;
      const points = signal.trace.map(({ t, live, held }) => ({ x: xOf(t), live, held }));
      const newest = points.at(-1);
      if (newest) points.push({ ...newest, x: width });

      for (const [base, sheet] of SHEET_LEVELS) {
        context.beginPath();
        points.forEach(({ x, held }, at) => {
          const y = yOf(Math.max(base, held));
          if (at === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        });
        for (let at = points.length - 1; at >= 0; at -= 1) context.lineTo(points[at].x, yOf(base));
        context.closePath();
        context.fillStyle = ramp[stateOf(base + 0.01)][sheet];
        context.fill();
      }

      context.lineWidth = 1.5;
      context.lineJoin = "round";
      context.strokeStyle = palette.ink;
      context.beginPath();
      points.forEach(({ x, live }, at) => {
        if (at === 0) context.moveTo(x, yOf(live));
        else context.lineTo(x, yOf(live));
      });
      context.stroke();

      const label = "ignored";
      context.font = `700 13px ${getComputedStyle(context.canvas).fontFamily}`;
      context.textBaseline = "top";
      context.fillStyle = palette.ink;
      const labelWidth = context.measureText(label).width;
      let free = 0;
      for (const spike of signal.spikes) {
        const x = xOf(spike);
        context.fillRect(Math.round(x) - 1, TOP - 7, 2, 7);
        const left = clamp(x - labelWidth / 2, 0, width - labelWidth);
        if (left < free) continue;
        context.fillText(label, left, 0);
        free = left + labelWidth + LABEL_GAP;
      }
    }

    context.fillStyle = palette.line;
    for (const { level } of THRESHOLDS) context.fillRect(0, Math.round(yOf(level)), width, 1);
    context.fillStyle = palette.edge;
    context.fillRect(0, height - 1, width, 1);
  });

  return (
    <div className={`relative ml-16 ${className}`}>
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      {THRESHOLDS.map(({ level, name }) => (
        <span
          key={name}
          className="absolute -left-16 text-sm text-muted"
          style={{ bottom: `calc(${level} * (100% - ${TOP}px) - 0.6rem)` }}
        >
          {name}
        </span>
      ))}
    </div>
  );
}
