"use client";

import { useCallback, useEffect, useState } from "react";
import { exampleReadings } from "@/lib/exampleDay";
import { DEFAULT_PLAN } from "@/lib/plan";
import { roomPath, SAMPLE_CODE } from "@/lib/readings";
import { heardLevel } from "@/lib/terrain";
import { MOOD } from "@/lib/tone";
import { useNudgeNotice } from "@/lib/useNudgeNotice";
import Link from "next/link";
import { Horizon } from "./Horizon";

const BUSY = exampleReadings(12);
const ZONE_IDS = DEFAULT_PLAN.zones.map((zone) => zone.id);
const CALM_TO = 0.22;
const CALM_MS = 16_000;

/** The room screen at noon. A nudge sends a wave over the hills and they sink for a while. */
export function ScreenDemo() {
  const [nudges, setNudges] = useState(0);
  const [calm, setCalm] = useState(false);
  const { nudged, nudgedAt } = useNudgeNotice(nudges);

  useEffect(() => {
    if (nudges === 0) return;
    const over = setTimeout(() => setCalm(false), CALM_MS);
    return () => clearTimeout(over);
  }, [nudges]);

  const levelOf = useCallback(
    (id: string) => heardLevel((BUSY[id]?.speechEnergy ?? 0) * (calm ? CALM_TO : 1)),
    [calm]
  );

  return (
    <div className={`overflow-hidden rounded-xl ${MOOD[calm ? "Quiet" : "Murmur"]}`}>
      <div className="flex flex-wrap items-start justify-between gap-5 p-5 sm:p-8">
        <p
          aria-live="polite"
          className="title min-h-[2.9em] max-w-[15ch] text-[2.5rem] leading-[0.95] sm:min-h-[1.9em] sm:max-w-[20ch] sm:text-6xl"
        >
          {nudged
            ? "Someone nearby asked for a little quiet."
            : calm
              ? "It’s quiet in here."
              : "Voices are carrying. A little softer, please."}
        </p>
        <button
          type="button"
          className="btn btn-primary btn-big"
          disabled={nudged}
          onClick={() => {
            setNudges((count) => count + 1);
            setCalm(true);
          }}
        >
          Send a silent nudge
        </button>
      </div>
      <div className="relative h-44 sm:h-72">
        <Horizon ids={ZONE_IDS} levelOf={levelOf} nudgedAt={nudgedAt} easeMs={1400} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 bg-surface px-5 py-2 text-sm sm:px-8">
        <p className="text-muted">Made-up noise, one hill for each spot in a library.</p>
        <Link
          href={`${roomPath(SAMPLE_CODE)}/kiosk`}
          className="link inline-flex min-h-11 items-center"
        >
          Open this screen full size
        </Link>
      </div>
    </div>
  );
}
