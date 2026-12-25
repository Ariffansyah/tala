"use client";

import { useEffect, useMemo, useState } from "react";
import { clockTime } from "@/lib/clock";
import { CLOSES, exampleReadings, OPENS } from "@/lib/exampleDay";
import { DEFAULT_PLAN, findZone, sizeOf } from "@/lib/plan";
import { bestSpot } from "@/lib/readings";
import { setStill, useStill } from "@/lib/theme";
import { Digits } from "./Digits";
import { FloorPlan } from "./FloorPlan";
import { planShape } from "./PlanSheet";
import { StateMark } from "./StateMark";

const HOUR_STEP = 0.25;
const HOUR_STEP_MS = 450;

const SOUNDS = { Quiet: "quiet", Murmur: "a murmur", Loud: "loud" };

export function ExampleDay() {
  const still = useStill();
  const [hour, setHour] = useState(10);
  const [paused, setPaused] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const playing = !paused && !still;
  const day = useMemo(() => exampleReadings(hour), [hour]);
  const best = bestSpot(DEFAULT_PLAN, day, "focus");
  const zone = findZone(DEFAULT_PLAN, picked) ?? best;
  const reading = zone && day[zone.id];
  const time = clockTime(new Date(2026, 0, 1, 0, hour * 60).getTime());

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => setHour((now) => (now >= CLOSES ? OPENS : now + HOUR_STEP)),
      HOUR_STEP_MS
    );
    return () => clearInterval(timer);
  }, [playing]);

  return (
    <section
      aria-label="An example day"
      className="hero-day"
      style={planShape(sizeOf(DEFAULT_PLAN))}
    >
      <FloorPlan
        plan={DEFAULT_PLAN}
        readings={day}
        selected={picked}
        best={best?.id}
        onSelect={(id) => setPicked(id === picked ? null : id)}
      />
      <div className="mt-3 flex items-center gap-4">
        <button
          type="button"
          className="btn w-20 shrink-0 min-[60rem]:bg-paper"
          aria-label={`${playing ? "Pause" : "Play"} the example day`}
          onClick={() => {
            if (still) setStill(false);
            setPaused(playing);
          }}
        >
          {playing ? "Pause" : "Play"}
        </button>
        <label htmlFor="example-hour" className="sr-only">
          Time of the example day
        </label>
        <input
          id="example-hour"
          type="range"
          aria-valuetext={`${time}, calmest at ${best?.name}`}
          min={OPENS}
          max={CLOSES}
          step={HOUR_STEP}
          value={hour}
          onChange={(event) => {
            setPaused(true);
            setHour(Number(event.target.value));
          }}
          className="h-11 min-w-0 flex-1"
        />
        <p className="title text-3xl leading-none">
          <Digits>{time}</Digits>
        </p>
      </div>
      {zone && reading && (
        <p className="mt-2 flex min-h-12 items-start gap-2">
          <StateMark state={reading.state} className="mt-1 size-4 shrink-0" />
          <span>
            <span className="font-bold">{zone.name}</span>{" "}
            {zone === best ? "is the best seat" : `is ${SOUNDS[reading.state]}`},{" "}
            {Math.round(reading.dbLevel)} dB.{" "}
            <span className="text-muted">
              This library is made up. A real one moves the same way.
            </span>
          </span>
        </p>
      )}
    </section>
  );
}
