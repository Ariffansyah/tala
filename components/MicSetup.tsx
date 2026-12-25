"use client";

import { useState } from "react";
import { TRIM_LIMIT, type Acoustics } from "@/lib/useAcoustics";

type Props = { mic: Pick<Acoustics, "engine" | "snapshot" | "silent" | "trim" | "setTrim" | "setQuiet"> };

export function MicSetup({ mic }: Props) {
  const [firstTime] = useState(mic.trim === null);
  const [saved, setSaved] = useState(false);
  const trim = mic.trim ?? 0;

  return (
    <details open={firstTime} className="rounded-md bg-soft px-4 text-sm">
      <summary className="flex min-h-12 items-center font-bold">Set up this microphone</summary>
      <div className="grid gap-3 pb-4">
        <p className="text-muted">
          Every microphone hears differently. When the room is quiet, press the button once, and
          Tala will know what quiet sounds like here.
        </p>
        <button
          type="button"
          className="btn"
          disabled={!mic.snapshot || mic.silent}
          onClick={() => {
            mic.setQuiet();
            setSaved(true);
          }}
        >
          The room is quiet now
        </button>
        <p role="status" className="empty:hidden">
          {saved && "Saved on this device. This moment now counts as quiet."}
        </p>
        <div>
          <label htmlFor="mic-trim" className="flex justify-between">
            <span>Or match a sound meter</span>
            <span className="text-muted tabular-nums">
              {trim > 0 ? "+" : ""}
              {trim} dB
            </span>
          </label>
          <input
            id="mic-trim"
            type="range"
            min={-TRIM_LIMIT}
            max={TRIM_LIMIT}
            step="1"
            value={trim}
            onChange={(event) => mic.setTrim(Number(event.target.value))}
            className="h-11 w-full"
          />
        </div>
        {mic.engine?.microphone && (
          <p className="break-words text-muted">Listening through {mic.engine.microphone}.</p>
        )}
      </div>
    </details>
  );
}
