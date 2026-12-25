"use client";

import { SPACE_KEEPS_MS, SPACE_LABEL, type Space, type SpaceLeft } from "@/lib/people";
import { MOOD } from "@/lib/tone";
import { useNow } from "@/lib/useNow";
import type { Sensor } from "@/lib/useSensor";
import { Digits } from "./Digits";
import { Segments } from "./Segments";
import { StateMark } from "./StateMark";
import { clockOf, TimerControls, type SeatProps } from "./Timer";
import { stillness } from "./ZonePanel";

const LEFT = Object.entries(SPACE_LABEL) as [SpaceLeft, string][];

type Props = SeatProps & {
  sensor: Sensor;
  space: Space | null;
  onSpace: (left: SpaceLeft) => void;
  onLeave: () => void;
  onStudy: () => void;
};

export function Seat({ sensor, space, onSpace, onLeave, onStudy, ...props }: Props) {
  const { zone, reading, study, history } = props;
  const now = useNow(1000);
  const clock = study.session && clockOf(study.session, now);
  const isSensor = sensor.zoneId === zone.id;
  const said = space && now - space.at < SPACE_KEEPS_MS ? space.left : null;
  return (
    <section
      aria-labelledby="seat-title"
      className={`grid gap-5 rounded-lg p-4 sm:p-5 ${MOOD[reading?.state ?? "Quiet"]}`}
    >
      <div>
        <div className="flex items-start justify-between gap-4">
          <h2 id="seat-title" className="title text-3xl leading-none">
            {zone.name}
          </h2>
          <button type="button" className="link -my-2.5 min-h-11 shrink-0" onClick={onLeave}>
            Leave this seat
          </button>
        </div>
        <p className="mt-2 flex items-center gap-2 text-muted">
          {reading && <StateMark state={reading.state} />}
          {reading
            ? `${stillness(reading, history, now)}, around ${Math.round(reading.dbLevel)} dB`
            : isSensor
              ? "Listening. The first reading takes a moment."
              : "No phone is listening here"}
        </p>
        {/* Wider screens show the spot panel, with the same button, beside the seat. */}
        <div className="mt-3 grid gap-2 empty:hidden sm:hidden">
          {!reading && !isSensor && (
            <>
              <button
                type="button"
                className="btn btn-big bg-paper"
                onClick={() => void sensor.start(zone.id)}
              >
                Listen from here
              </button>
              <p className="text-sm text-muted">
                Sends loudness readings from this device. Sound never leaves it.
              </p>
            </>
          )}
          {isSensor && sensor.silent && (
            <p role="alert" className="note mood-murmur">
              No sound is arriving. Check that the microphone is not muted.
            </p>
          )}
          {sensor.problem && (
            <p role="alert" className="note mood-murmur">
              {sensor.problem}
            </p>
          )}
        </div>
      </div>
      {clock && (
        <div>
          <p className="title text-6xl leading-none" role="timer">
            <Digits>{clock.text}</Digits>
          </p>
          <p className="mt-1.5 text-muted">{clock.note}</p>
        </div>
      )}
      <TimerControls {...props} />
      <button
        type="button"
        className={`btn btn-big ${clock ? "btn-primary" : "bg-paper"}`}
        onClick={onStudy}
      >
        Open the study view
      </button>
      <div className="border-t border-ink/15 pt-4">
        <Segments
          name="space"
          legend="Seats left at this spot?"
          value={said}
          options={LEFT}
          onChange={onSpace}
        />
        <p className="mt-2 text-sm text-muted" role="status">
          {said
            ? "On the map for everyone. It goes away when you leave, or after an hour."
            : "One tap helps the next person. The best seat skips a full spot."}
        </p>
      </div>
    </section>
  );
}
