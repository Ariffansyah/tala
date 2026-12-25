"use client";

import { useEffect, useRef } from "react";
import type { RoomState } from "@/lib/classifier";
import { drawPaper } from "@/lib/paper";
import { HEAT, rippleAt } from "@/lib/stack";
import { useDark } from "@/lib/theme";
import { useCanvas } from "@/lib/useCanvas";

const UNIT_PX = 620;
const STRIP_TALL = 1.647;
const STRIP_TOP = 0.206;
const EASE_MS = 900;
const FOLLOW_MS = 220;
const RIPPLE_MS = 1700;
const REACH = 0.75;
const BUMP = 0.13;
const STILL_AT = 40;

type Point = { x: number; y: number };

type Props = { state?: RoomState; touch?: boolean };

/** Stacked paper whose colour follows a state. With `touch` it rises under the pointer. */
export function PaperArt({ state = "Quiet", touch = false }: Props) {
  const dark = useDark();
  const kept = useRef({
    heat: HEAT[state],
    at: 0,
    pointer: null as Point | null,
    bump: { x: 0.5, y: 0.5, lift: 0 },
    taps: [] as (Point & { at: number })[],
  });

  const canvas = useCanvas(({ context, width, height, ratio, now, still }) => {
    const mine = kept.current;
    const elapsed = still ? Infinity : now - mine.at;
    mine.at = now;
    const easing = Math.abs(HEAT[state] - mine.heat) > 0.003;
    mine.heat += (HEAT[state] - mine.heat) * (1 - Math.exp(-elapsed / EASE_MS));

    const unit = Math.min(width, UNIT_PX);
    const strip = height < unit * 0.75;
    const { bump, pointer } = mine;
    const follow = 1 - Math.exp(-elapsed / FOLLOW_MS);
    if (pointer && bump.lift < 0.01) Object.assign(bump, pointer);
    if (pointer) {
      bump.x += (pointer.x - bump.x) * follow;
      bump.y += (pointer.y - bump.y) * follow;
    }
    bump.lift += ((pointer && !still ? BUMP : 0) - bump.lift) * follow;
    mine.taps = still ? [] : mine.taps.filter(({ at }) => now - at < RIPPLE_MS);
    const top = strip ? STRIP_TOP : 0;
    const place = ({ x, y }: Point) => ({ x: x / unit, y: y / unit + top });

    drawPaper(context, {
      width,
      height,
      ratio,
      dark,
      seconds: still ? STILL_AT : now / 1000 + STILL_AT,
      across: width / unit,
      top,
      hills: [],
      art: { heat: mine.heat, tall: strip ? STRIP_TALL : height / unit },
      ripples: [
        { ...place(bump), radius: 0, lift: bump.lift },
        ...mine.taps.slice(-3).map((tap) => {
          const { x, y } = place(tap);
          return rippleAt(x, y, (now - tap.at) / RIPPLE_MS, REACH);
        }),
      ],
    });
    return !easing && mine.taps.length === 0 && bump.lift < 0.005;
  });

  useEffect(() => {
    const area = touch ? canvas.current?.parentElement?.parentElement : null;
    if (!area) return;
    const point = (event: PointerEvent) => {
      const box = canvas.current?.getBoundingClientRect();
      return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) };
    };
    const move = (event: PointerEvent) => {
      kept.current.pointer = point(event);
    };
    const press = (event: PointerEvent) => {
      kept.current.taps.push({ ...point(event), at: performance.now() });
    };
    const leave = () => {
      kept.current.pointer = null;
    };
    const quit = new AbortController();
    const { signal } = quit;
    area.addEventListener("pointermove", move, { signal });
    area.addEventListener("pointerdown", press, { signal });
    area.addEventListener("pointerleave", leave, { signal });
    area.addEventListener("pointercancel", leave, { signal });
    return () => quit.abort();
  }, [canvas, touch]);

  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />;
}
