"use client";

import { useEffect, useRef, useState } from "react";
import { clockTime } from "@/lib/clock";
import type { Zone } from "@/lib/plan";
import { TONE } from "@/lib/tone";
import { useNow } from "@/lib/useNow";
import { useWakeLock } from "@/lib/useWakeLock";
import { TimerControls, timeLeft, type SeatProps } from "./Seat";
import { StateMark } from "./StateMark";
import { stillness } from "./ZonePanel";

const SAYS = {
  Quiet: "It’s quiet.",
  Murmur: "A few voices nearby.",
  Loud: "It’s loud here.",
} as const;

type Props = SeatProps & {
  quieter: Zone | undefined;
  onAsk: () => Promise<string>;
  onShow: (zoneId: string) => void;
  onClose: () => void;
};

export function StudyView({ quieter, onAsk, onShow, onClose, ...props }: Props) {
  const { zone, reading, history } = props;
  const { session } = props.timer;
  const dialog = useRef<HTMLDialogElement>(null);
  const now = useNow(1000);
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const noisy = reading !== undefined && reading.state !== "Quiet";
  useWakeLock(true);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const ask = async () => {
    setAsking(true);
    setAnswer(await onAsk());
    setAsking(false);
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="study-title"
      className={`study-view ${TONE[reading?.state ?? "Quiet"]}`}
    >
      <div className="flex items-center justify-between gap-4 landscape:col-span-2">
        <h2 id="study-title" className="text-lg font-medium">
          {zone.name}
        </h2>
        <button type="button" className="btn shrink-0" onClick={() => dialog.current?.close()}>
          Back to the room
        </button>
      </div>

      <div className="study-clock self-center">
        <p className="study-time title" role={session ? "timer" : undefined}>
          {session ? timeLeft(session, now) : clockTime(now)}
        </p>
        <p className="mt-3 text-muted">
          {session ? `Timer for ${session.minutes} minutes` : "The time now. No timer is running."}
        </p>
        <p className="title mt-6 flex items-center gap-3 text-4xl short:mt-3 leading-none" aria-live="polite">
          {reading && <StateMark state={reading.state} plain className="size-6" />}
          {reading ? SAYS[reading.state] : "Nobody is listening here."}
        </p>
        <p className="mt-2 text-lg text-muted">
          {reading
            ? `${stillness(reading, history, now)}, around ${Math.round(reading.dbLevel)} dB.`
            : "The timer still runs. There is no noise report without a phone in this zone."}
        </p>
      </div>

      <div className="grid gap-3 self-end">
        {noisy && (
          <div className="flex flex-wrap gap-2 *:flex-1">
            <button
              type="button"
              className="btn btn-primary"
              disabled={asking}
              onClick={() => void ask()}
            >
              Ask them for quiet
            </button>
            {quieter && (
              <button type="button" className="btn" onClick={() => onShow(quieter.id)}>
                Show {quieter.name}
              </button>
            )}
          </div>
        )}
        <TimerControls {...props} />
        <p className="text-sm text-muted" role="status">
          {noisy && answer
            ? answer
            : "wakeLock" in navigator
              ? "The screen stays on while this is open. It changes colour when voices rise."
              : "It changes colour when voices rise."}
        </p>
      </div>
    </dialog>
  );
}
