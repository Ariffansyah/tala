"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { clockTime, countdown, hourLabel, MINUTE_MS } from "@/lib/clock";
import {
  advice,
  earlierReadings,
  stoppedPhones,
  weekCsv,
  type History,
} from "@/lib/history";
import { copyOwnerLink, useOwner, useOwnerLink } from "@/lib/owner";
import { findZone, MAX_NOTICE, sizeOf, USE_LABEL, type Plan, type Zone, type ZoneUse } from "@/lib/plan";
import { spacesNow } from "@/lib/people";
import { PHONE_HASH, usePass } from "@/lib/phone";
import type { ZoneReadings } from "@/lib/readings";
import { roundAt } from "@/lib/rules";
import { useHistory } from "@/lib/useHistory";
import { useNow } from "@/lib/useNow";
import { usePhoneOrigin } from "@/lib/useOrigin";
import { useRoom } from "@/lib/useRoom";
import { Choice } from "./Choice";
import { Digits } from "./Digits";
import { FloorPlan } from "./FloorPlan";
import { Fold } from "./Fold";
import { Lead } from "./Lead";
import { OwnerCard } from "./OwnerCard";
import { DISCARD, PlanEditor } from "./PlanEditor";
import { planShape } from "./PlanSheet";
import { QrCode } from "./QrCode";
import { Segments } from "./Segments";
import { BackLink, Page } from "./Shell";
import { StateMark } from "./StateMark";

type Save = (patch: Partial<Plan>) => Promise<void>;

const PACES = [
  { focus: 25, rest: 5 },
  { focus: 50, rest: 10 },
];

function RoundsControl({ plan, now, save }: { plan: Plan; now: number; save: Save }) {
  const [pace, setPace] = useState(0);
  const [count, setCount] = useState("4");
  const round = plan.rounds ? roundAt(plan.rounds, now) : null;
  if (round && round.kind !== "silent")
    return (
      <Fold
        group="desk"
        title="Focus rounds"
        note={
          round.kind === "focus"
            ? `Round ${round.round} of ${round.count}. Every low-voice zone is silent until ${round.until}.`
            : `Break until ${round.until}, then round ${round.round + 1} of ${round.count}.`
        }
      >
        <p className="title text-6xl leading-none">
          <Digits>{countdown(round.endsAt - now)}</Digits>
        </p>
        <button type="button" className="btn" onClick={() => void save({ rounds: undefined })}>
          End the rounds
        </button>
      </Fold>
    );
  return (
    <Fold
      group="desk"
      title="Focus rounds"
      note="The whole room works in silence, then takes a break together. The room screen counts down."
    >
      <div className="grid grid-cols-2 items-end gap-3">
        <Segments
          name="pace"
          legend="Work + break, minutes"
          value={pace}
          options={PACES.map(({ focus, rest }, index) => [index, `${focus} + ${rest}`] as const)}
          onChange={setPace}
        />
        <Choice
          label="Number of rounds"
          value={count}
          onChange={setCount}
          options={["1", "2", "3", "4", "6"].map((n) => [n, `${n} ${n === "1" ? "round" : "rounds"}`])}
        />
      </div>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() =>
          void save({ rounds: { ...PACES[pace], count: Number(count), startedAt: Date.now() } })
        }
      >
        Start the first round
      </button>
    </Fold>
  );
}

const HOURS = Array.from({ length: 24 }, (_, hour) => [String(hour), hourLabel(hour)] as const);

function SilentHoursControl({ plan, save }: { plan: Plan; save: Save }) {
  const [from, setFrom] = useState(String(plan.silentHours?.from ?? 18));
  const [to, setTo] = useState(String(plan.silentHours?.to ?? 22));
  const kept = plan.silentHours;
  const changed = !kept || String(kept.from) !== from || String(kept.to) !== to;
  return (
    <Fold
      group="desk"
      title="Silent hours"
      note={
        kept
          ? `Every zone is silent from ${hourLabel(kept.from)} to ${hourLabel(kept.to)}, every day.`
          : "Pick the hours when every zone turns silent, group zones included."
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Choice label="From" value={from} onChange={setFrom} options={HOURS} />
        <Choice label="To" value={to} onChange={setTo} options={HOURS} />
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn flex-1"
          disabled={!changed || from === to}
          onClick={() =>
            void save({
              silentHours: {
                from: Number(from),
                to: Number(to),
                timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              },
            })
          }
        >
          {kept ? "Change the hours" : "Set the hours"}
        </button>
        {kept && (
          <button
            type="button"
            className="btn"
            onClick={() => void save({ silentHours: undefined })}
          >
            Turn off
          </button>
        )}
      </div>
    </Fold>
  );
}

function NoticeControl({ plan, save }: { plan: Plan; save: Save }) {
  const [text, setText] = useState(plan.notice ?? "");
  return (
    <Fold
      group="desk"
      title="Message to the room"
      note={
        plan.notice
          ? `Showing: ${plan.notice}`
          : "Shown on the room screen and above the map."
      }
    >
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save({ notice: text.trim() || undefined });
        }}
      >
        <div>
          <label htmlFor="notice" className="mb-1.5 block text-sm font-bold">
            Message
          </label>
          <input
            id="notice"
            value={text}
            maxLength={MAX_NOTICE}
            autoComplete="off"
            onChange={(event) => setText(event.target.value)}
            className="field"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="btn flex-1"
            disabled={text.trim() === (plan.notice ?? "") || text.trim() === ""}
          >
            Show the message
          </button>
          {plan.notice && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setText("");
                void save({ notice: undefined });
              }}
            >
              Take it down
            </button>
          )}
        </div>
      </form>
    </Fold>
  );
}

type PhonesProps = {
  code: string;
  plan: Plan;
  readings: ZoneReadings;
  history: History | null;
  open: string | null;
  onOpen: (zoneId: string | null) => void;
};

function Phones({ code, plan, readings, history, open, onOpen }: PhonesProps) {
  const origin = usePhoneOrigin();
  const pass = usePass(code);
  const status = (zone: Zone) => {
    const live = readings[zone.id];
    if (live) return `Listening now. ${live.state}, ${Math.round(live.dbLevel)} dB.`;
    const last = Math.max(
      0,
      ...(history?.recent ?? []).filter((minute) => minute.zoneId === zone.id).map(({ at }) => at)
    );
    return last > 0
      ? `Not listening. Last reading at ${clockTime(last)}.`
      : "No reading in the last hour.";
  };
  const live = plan.zones.filter((zone) => readings[zone.id]).length;
  return (
    <section aria-labelledby="phones-title">
      <Lead
        id="phones-title"
        title={`${live} of ${plan.zones.length} zones have a phone listening.`}
        className="text-xl"
      >
        {origin === null
          ? "Phones only allow a microphone on an https address, and this address is not one, so there are no codes to scan yet. The README explains how to put Tala online."
          : "Each zone has its own code. Scan it with the phone you want to leave there, and the room opens on that zone."}
      </Lead>
      <ul className="mt-5 border-b border-line">
        {plan.zones.map((zone) => (
          <li key={zone.id} className="border-t border-line py-3">
            <div className="flex items-center justify-between gap-4">
              <p className="min-w-0">
                <span className="flex items-center gap-2 font-bold">
                  {readings[zone.id] && <StateMark state={readings[zone.id]!.state} />}
                  {zone.name}
                </span>
                <span className="block text-sm text-muted">{status(zone)}</span>
              </p>
              {origin && (
                <button
                  type="button"
                  className="btn shrink-0"
                  aria-expanded={open === zone.id}
                  onClick={() => onOpen(open === zone.id ? null : zone.id)}
                >
                  {open === zone.id ? "Hide code" : "Show code"}
                </button>
              )}
            </div>
            {origin && open === zone.id && (
              <QrCode
                text={`${origin}/room/${code}?zone=${zone.id}${pass ? PHONE_HASH + pass : ""}`}
                label={`QR code for ${zone.name}`}
                className="mt-3 size-48"
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

const CHANGE: Record<ZoneUse, string> = {
  silent: "Make it silent",
  quiet: "Allow low voices",
  group: "Make it group work",
};

type FitProps = { plan: Plan; history: History | null; save: Save };

function Fit({ plan, history, save }: FitProps) {
  const found = history ? advice(plan, history.week) : [];
  const say = ({ zone, share, hour }: (typeof found)[number]) => {
    const percent = `${Math.round(share * 100)}%`;
    if (zone.use === "group")
      return `Marked group work, but voices were heard in only ${percent} of the measured minutes.`;
    return zone.use === "silent"
      ? `Marked silent, but voices were heard in ${percent} of the measured minutes, most around ${hourLabel(hour)}.`
      : `Marked low voices, but ${percent} of the measured minutes were loud, most around ${hourLabel(hour)}.`;
  };
  if (found.length === 0) return null;
  return (
    <section aria-labelledby="fit-title">
      <h2 id="fit-title" className="title text-xl leading-tight">
        The plan and the room disagree
      </h2>
      <ul className="mt-5 border-b border-line">
        {found.map((one) => (
          <li
            key={one.zone.id}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line py-3"
          >
            <p className="min-w-0 flex-1 basis-64">
              <span className="block font-bold">{one.zone.name}</span>
              <span className="block text-sm text-muted">{say(one)}</span>
            </p>
            <button
              type="button"
              className="btn"
              onClick={() =>
                void save({
                  zones: plan.zones.map((zone) =>
                    zone.id === one.zone.id ? { ...zone, use: one.use } : zone
                  ),
                })
              }
            >
              {CHANGE[one.use]}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Keep({ code, plan, history }: { code: string; plan: Plan; history: History | null }) {
  const [message, setMessage] = useState<string | null>(null);
  const empty = !history || history.week.length === 0;

  const copy = async () => {
    setMessage(
      (await copyOwnerLink(code))
        ? "Owner link copied. Anyone who opens it can run this room."
        : "Copying was blocked by the browser. Allow the clipboard and try again."
    );
  };

  const download = () => {
    if (!history) return;
    const file = new Blob([`\uFEFF${weekCsv(plan, history.week)}`], { type: "text/csv" });
    const address = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = address;
    anchor.download = `tala-${code}.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(address), MINUTE_MS);
    setMessage("Saved: one row per zone, weekday and hour, from the last 28 days.");
  };

  return (
    <Fold
      group="desk"
      title="Hand it over"
      note="The owner link opens this page on another device. The averages open in any spreadsheet."
    >
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn" onClick={() => void copy()}>
          Copy owner link
        </button>
        <button type="button" className="btn" disabled={empty} onClick={download}>
          Download averages
        </button>
      </div>
      <p className="text-sm text-muted empty:hidden" aria-live="polite">
        {message ?? (empty ? "There are no averages to download yet." : "")}
      </p>
    </Fold>
  );
}

export function Desk({ code, plan: serverPlan }: { code: string; plan: Plan }) {
  const room = useRoom(code, serverPlan);
  const { history } = useHistory(code, 0);
  const owner = useOwner(code);
  const now = useNow(1000);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const unsaved = useRef(false);
  const linkProblem = useOwnerLink(code);
  const { plan, readings, people, savePlan } = room;
  const minute = Math.floor(now / MINUTE_MS) * MINUTE_MS;
  const earlier = useMemo(
    () => earlierReadings(plan, readings, history?.recent ?? [], minute),
    [plan, readings, history, minute]
  );
  const spaces = useMemo(() => spacesNow(people, minute), [people, minute]);
  const stopped =
    owner && room.settled ? stoppedPhones(plan, readings, history?.recent ?? [], minute) : [];

  const save: Save = async (patch) => {
    setSaving(true);
    setProblem(await savePlan({ ...plan, ...patch }));
    setSaving(false);
  };
  const closeEditor = () => {
    if (!unsaved.current || confirm(DISCARD)) setEditing(false);
  };

  return (
    <Page
      back={
        editing ? (
          <BackLink
            href={`/room/${code}/desk`}
            to="Front desk"
            onClick={(event) => {
              event.preventDefault();
              closeEditor();
            }}
          />
        ) : (
          <BackLink href={`/room/${code}`} to="Map" />
        )
      }
      code={code}
      state={stopped.length > 0 ? "Murmur" : "Quiet"}
    >
      <div className="mb-5 grid gap-2 empty:hidden">
        {!editing && <OwnerCard code={code} />}
        {(problem ?? linkProblem) && (
          <p role="alert" className="note mood-loud">
            {problem ?? linkProblem}
          </p>
        )}
        {room.connection === "offline" && (
          <p role="alert" className="note mood-murmur">
            The live connection dropped. Reconnecting, so phones that are listening may not show here.
          </p>
        )}
        {stopped.length > 0 && (
          <div role="alert" className="note mood-murmur">
            {stopped.map(({ zone, at }) => (
              <p key={zone.id}>
                The phone at {zone.name} stopped listening around {clockTime(at)}.{" "}
                <span className="font-normal">
                  Check that it has power and that the page is still open.
                </span>
              </p>
            ))}
          </div>
        )}
      </div>
      {now === 0 ? (
        <p className="text-muted">Opening the front desk.</p>
      ) : !owner ? (
        <>
          <Lead as="h1" title="This page is for the room’s owner.">
            The browser that created {code} is its owner. In that browser, open the front desk, then
            Hand it over, and choose Copy owner link. Open that link here to run the room from this
            browser too.
          </Lead>
          <Link href={`/room/${code}`} className="btn btn-big btn-primary mt-8">
            Open the map
          </Link>
        </>
      ) : editing ? (
        <PlanEditor plan={plan} unsavedRef={unsaved} onSave={savePlan} onClose={closeEditor} />
      ) : (
        <div className="room-grid" style={planShape(sizeOf(plan))}>
          <div className="room-main">
            <div className="plan-fit">
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
                <h1 className="title text-3xl leading-tight sm:text-4xl">Front desk</h1>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={saving}
                    onClick={() => setEditing(true)}
                  >
                    Edit the plan
                  </button>
                  <Link href={`/room/${code}/signs`} className="btn">
                    Print
                  </Link>
                </div>
              </div>
              <div className="mt-5">
                <FloorPlan
                  plan={plan}
                  readings={readings}
                  earlier={earlier}
                  now={now}
                  seats={room.seats}
                  spaces={spaces}
                  selected={open}
                  captionFor={(id) => USE_LABEL[findZone(plan, id)!.use]}
                  onSelect={(id) => setOpen(open === id ? null : id)}
                />
              </div>
            </div>
            <div className="grid content-start gap-14">
              <Phones
                code={code}
                plan={plan}
                readings={readings}
                history={history}
                open={open}
                onOpen={setOpen}
              />
              <fieldset disabled={saving}>
                <Fit plan={plan} history={history} save={save} />
              </fieldset>
            </div>
          </div>
          <div>
            <fieldset className="folds" disabled={saving}>
              <RoundsControl plan={plan} now={now} save={save} />
              <SilentHoursControl
                key={JSON.stringify(plan.silentHours)}
                plan={plan}
                save={save}
              />
              <NoticeControl key={plan.notice} plan={plan} save={save} />
              <Keep code={code} plan={plan} history={history} />
            </fieldset>
          </div>
        </div>
      )}
    </Page>
  );
}
