"use client";

import { useState } from "react";
import type { Zone } from "@/lib/plan";
import { Choice } from "./Choice";

type Props = { zones: readonly Zone[]; best: string | undefined; onSit: (zoneId: string) => void };

export function SitDown({ zones, best, onSit }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const value = picked ?? best ?? zones[0].id;
  return (
    <section aria-labelledby="sit-title" className="brand grid gap-4 rounded-lg p-4">
      <div>
        <h2 id="sit-title" className="title text-3xl leading-none">
          Where are you sitting?
        </h2>
        <p className="mt-2 text-muted">
          You get a timer, a noise report, and a calm screen to leave beside your book.
        </p>
      </div>
      <Choice
        label="Zone"
        hideLabel
        value={value}
        onChange={setPicked}
        options={zones.map((zone) => [zone.id, zone.name] as const)}
      />
      <button type="button" className="btn btn-primary" onClick={() => onSit(value)}>
        Sit here
      </button>
    </section>
  );
}
