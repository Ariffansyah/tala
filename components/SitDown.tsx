"use client";

import { useState } from "react";
import type { Zone } from "@/lib/plan";
import { Choice } from "./Choice";
import { Lead } from "./Lead";

type Props = { zones: readonly Zone[]; best: string | undefined; onSit: (zoneId: string) => void };

export function SitDown({ zones, best, onSit }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const value = picked ?? best ?? zones[0].id;
  return (
    <section aria-labelledby="sit-title" className="grid gap-4">
      <Lead id="sit-title" title="Where are you sitting?" className="text-xl">
        Check in to run a study timer, join people at your table, and leave a calm screen beside
        your book.
      </Lead>
      <Choice
        label="Your spot"
        value={value}
        onChange={setPicked}
        options={zones.map((zone) => [zone.id, zone.name] as const)}
      />
      <button type="button" className="btn btn-big btn-primary" onClick={() => onSit(value)}>
        Sit here
      </button>
    </section>
  );
}
