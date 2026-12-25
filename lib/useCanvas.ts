"use client";

import { useEffect, useRef } from "react";
import { isStill } from "./theme";

export type Surface = {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  ratio: number;
  now: number;
  resized: boolean;
  still: boolean;
};

const BUSY_MS = 30;
const DRIFT_MS = 80;
const STILL_REFRESH_MS = 500;
const MAX_PIXELS = 1_800_000;

/** `paint` returns true while only the slow drift is left, so a phone can draw less often. */
export function useCanvas(paint: (surface: Surface) => boolean | void) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef(paint);

  useEffect(() => {
    latest.current = paint;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    let visible = true;
    let paintedAt = -Infinity;
    let drifting = false;
    let frame = 0;

    const observer = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
    });
    observer.observe(canvas);

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const still = isStill();
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!visible || width === 0 || height === 0) return;
      const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (width * height)));
      const pixelWidth = Math.round(width * ratio);
      const pixelHeight = Math.round(height * ratio);
      const resized = canvas.width !== pixelWidth || canvas.height !== pixelHeight;
      const wait = still ? STILL_REFRESH_MS : drifting ? DRIFT_MS : BUSY_MS;
      if (!resized && now - paintedAt < wait) return;
      paintedAt = now;
      if (resized) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      drifting =
        latest.current({ context, width, height, ratio, now, resized, still }) === true;
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return canvasRef;
}
