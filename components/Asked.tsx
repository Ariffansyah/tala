"use client";

import { useEffect } from "react";
import { buzz } from "@/lib/alert";
import type { Zone } from "@/lib/plan";
import { useNudgeNotice } from "@/lib/useNudgeNotice";

/** Tells a listening phone that someone asked for quiet while its table sign is closed. */
export function Asked({ zone, nudges }: { zone: Zone; nudges: number }) {
  const { nudged } = useNudgeNotice(nudges);
  useEffect(() => {
    if (nudged) buzz();
  }, [nudged]);
  if (!nudged) return null;
  return (
    <div role="alert" className="min-h-14">
      Someone near {zone.name} asked for a little quiet
    </div>
  );
}
