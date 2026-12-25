"use client";

import { useEffect, useRef, useState } from "react";
import { clockTime } from "@/lib/clock";
import type { Zone } from "@/lib/plan";
import { useNow } from "@/lib/useNow";
import { useWakeLock } from "@/lib/useWakeLock";
import { Digits } from "./Digits";
import { PaperArt } from "./PaperArt";
import { StateMark } from "./StateMark";
import { clockOf, TimerControls, type SeatProps } from "./Timer";
import { stillness } from "./ZonePanel";

const SAYS = {
  Quiet: "It’s quiet.",
  Murmur: "A few voices nearby.",
  Loud: "It’s loud here.",
} as const;

type Props = SeatProps & {
  quieter: Zone | undefined;
  onAsk: () => Promise<string>;
  onMove: (zoneId: string) => void;
  onClose: () => void;
};

export function StudyView({ quieter, onAsk, onMove, onClose, ...props }: Props) {
  const { zone, reading, history } = props;
  const { session } = props.study;
  const dialog = useRef<HTMLDialogElement>(null);
  const now = useNow(1000);
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const noisy = reading !== undefined && reading.state !== "Quiet" && zone.use !== "group";
  const clock = session ? clockOf(session, now) : { text: clockTime(now), note: "The time now" };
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
    <dialog ref={dialog} onClose={onClose} aria-labelledby="study-title" className="study-view">
      <div className="study-art">
        <PaperArt state={reading?.state} />
      </div>
      <div className="study-sheet">
        <div className="flex items-start justify-between gap-4">
          <h2 id="study-title" className="title text-xl leading-tight">
            {zone.name}
          </h2>
          <button
            type="button"
            className="btn -mt-2 shrink-0"
            onClick={() => dialog.current?.close()}
          >
            Back to the room
          </button>
        </div>

        <div className="study-clock">
          <p className="study-time title" role={session ? "timer" : undefined}>
            <Digits>{clock.text}</Digits>
          </p>
          <p className="mt-3 text-lg text-muted">{clock.note}</p>
          <p
            className="title mt-5 flex items-center gap-3 text-3xl leading-none short:mt-3 short:text-2xl"
            aria-live="polite"
          >
            {reading && <StateMark state={reading.state} className="size-6" />}
            {reading ? SAYS[reading.state] : "Nobody is listening here."}
          </p>
          <p className="mt-1.5 text-muted">
            {reading
              ? `${stillness(reading, history, now)}, around ${Math.round(reading.dbLevel)} dB`
              : "The timer still runs. Your week shows these minutes as not measured."}
          </p>
        </div>

        <div className="grid gap-3">
          {noisy && (
            <div className="flex flex-wrap gap-2 *:flex-1">
              <button type="button" className="btn" disabled={asking} onClick={() => void ask()}>
                Ask them for quiet
              </button>
              {quieter && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onMove(quieter.id)}
                >
                  Move to {quieter.name}
                </button>
              )}
            </div>
          )}
          {noisy && answer && (
            <p className="text-sm text-muted" role="status">
              {answer}
            </p>
          )}
          <TimerControls {...props} />
        </div>
      </div>
    </dialog>
  );
}
