"use client";

import { bandsFor } from "@/lib/bands";
import { clamp, LOUD_AT, MURMUR_AT, stateOf } from "@/lib/classifier";
import { TRACE_MS, type Signal } from "@/lib/signal";
import { readPalette } from "@/lib/theme";
import { useCanvas } from "@/lib/useCanvas";

const THRESHOLDS = [
  { level: MURMUR_AT, name: "Murmur" },
  { level: LOUD_AT, name: "Loud" },
] as const;

const TOP = 22;
const LABEL_GAP = 6;

const TONE = { Quiet: "quiet", Murmur: "murmur", Loud: "loud" } as const;

type Props = { signalOf: () => Signal | undefined; className?: string };

export function Trace({ signalOf, className = "h-32" }: Props) {
  const canvas = useCanvas(({ context, width, height, now }) => {
    const palette = readPalette();
    const signal = signalOf();
    context.clearRect(0, 0, width, height);
    const floor = height - 1;
    const yOf = (level: number) => floor - level * (floor - TOP);

    if (signal) {
      const xOf = (t: number) => width - ((now - t) / TRACE_MS) * width;
      const points = signal.trace.map(({ t, live, held }) => ({ x: xOf(t), live, held }));
      const newest = points.at(-1);
      if (newest) points.push({ ...newest, x: width });

      bandsFor(palette).forEach((band, index) => {
        const base = index === 0 ? 0 : band.level;
        context.beginPath();
        points.forEach(({ x, held }, at) => {
          const y = yOf(Math.max(base, held));
          if (at === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        });
        for (let at = points.length - 1; at >= 0; at -= 1) context.lineTo(points[at].x, yOf(base));
        context.closePath();
        context.fillStyle = band.fill;
        context.fill();
      });

      context.lineWidth = 1;
      context.strokeStyle = palette.muted;
      context.beginPath();
      points.forEach(({ x, live }, at) => {
        if (at === 0) context.moveTo(x, yOf(live));
        else context.lineTo(x, yOf(live));
      });
      context.stroke();

      context.lineWidth = 2.5;
      context.lineJoin = "round";
      for (let at = 1; at < points.length; at += 1) {
        const from = points[at - 1];
        const to = points[at];
        context.strokeStyle = palette[TONE[stateOf(to.held)]];
        context.beginPath();
        context.moveTo(from.x, yOf(from.held));
        context.lineTo(to.x, yOf(to.held));
        context.stroke();
      }

      const label = "ignored";
      context.font = `500 12px ${getComputedStyle(context.canvas).fontFamily}`;
      context.textBaseline = "top";
      context.fillStyle = palette.ink;
      const labelWidth = context.measureText(label).width;
      let free = 0;
      for (const spike of signal.spikes) {
        const x = xOf(spike);
        context.fillRect(Math.round(x), TOP - 7, 1, 7);
        const left = clamp(x - labelWidth / 2, 0, width - labelWidth);
        if (left < free) continue;
        context.fillText(label, left, 0);
        free = left + labelWidth + LABEL_GAP;
      }
    }

    context.setLineDash([2, 4]);
    context.lineWidth = 1;
    context.strokeStyle = palette.edge;
    for (const { level } of THRESHOLDS) {
      const y = Math.round(yOf(level)) + 0.5;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }
    context.setLineDash([]);
    context.fillStyle = palette.edge;
    context.fillRect(0, height - 1, width, 1);
  });

  return (
    <div className={`relative ml-14 ${className}`}>
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      {THRESHOLDS.map(({ level, name }) => (
        <span
          key={name}
          className="absolute -left-14 text-xs text-muted"
          style={{ bottom: `calc(${level} * (100% - ${TOP}px) - 0.5rem)` }}
        >
          {name}
        </span>
      ))}
    </div>
  );
}
