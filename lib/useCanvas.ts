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

const STILL_REFRESH_MS = 500;

export function useCanvas(paint: (surface: Surface) => void) {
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
    let frame = 0;

    const observer = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
    });
    observer.observe(canvas);

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const still = isStill();
      if (!visible || (still && now - paintedAt < STILL_REFRESH_MS)) return;
      const { clientWidth: width, clientHeight: height } = canvas;
      if (width === 0 || height === 0) return;
      paintedAt = now;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(width * ratio);
      const pixelHeight = Math.round(height * ratio);
      const resized = canvas.width !== pixelWidth || canvas.height !== pixelHeight;
      if (resized) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      latest.current({ context, width, height, ratio, now, resized, still });
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return canvasRef;
}
