import { hourLabel, minutesText } from "@/lib/clock";
import { usualSpot, type History } from "@/lib/history";
import { findZone, SEATING_LABEL, type Plan, type Seating, type Zone } from "@/lib/plan";
import { TONE } from "@/lib/tone";
import { liveCount, RANK, type Intent, type ZoneReadings } from "@/lib/readings";
import { minutesSince } from "./FloorPlan";
import { stillness } from "./ZonePanel";

type Props = {
  plan: Plan;
  readings: ZoneReadings;
  earlier: ZoneReadings;
  settled: boolean;
  intent: Intent;
  seating: Seating | null;
  best: Zone | undefined;
  seat: string | null;
  history: History | null;
  now: number;
};

function compose(props: Props) {
  const { plan, readings, earlier, settled, intent, seating, best, seat, history, now } = props;
  const hour = new Date(now).getHours();
  const usual = history && now > 0 ? usualSpot(plan, history.week, hour) : null;
  if (liveCount(plan, readings) + liveCount(plan, earlier) === 0)
    return settled
      ? usual && intent === "focus"
        ? {
            lead: `Usually quietest around ${hourLabel(hour)}`,
            title: usual.zone.name,
            detail: `Near ${Math.round(usual.avgDb)} dB on past days. Nobody is listening right now.`,
          }
        : {
            lead: "Nobody is listening yet.",
            title: "Pick a zone to start.",
            detail: "Tap the zone you are in and choose Listen from here.",
          }
      : {
          lead: "One moment.",
          title: "Finding the sensors.",
          detail: "Each one reports every two seconds.",
        };

  const chair = findZone(plan, seat);
  const here = chair && readings[chair.id];
  const there = best && readings[best.id];
  const before = best && earlier[best.id];
  if (chair && here) {
    if (here.state === "Quiet" || (chair.use === "group" && intent === "talk"))
      return {
        lead: `You’re at ${chair.name}.`,
        title: here.state === "Quiet" ? "It’s quiet." : "Talking is fine.",
        detail: `${stillness(here, history, now)}.`,
      };
    if (best && there && RANK[there.state] < RANK[here.state])
      return {
        lead: `${chair.name} is getting loud.`,
        title: `Try ${best.name}.`,
        detail: `${stillness(there, history, now)} over there.`,
      };
    return {
      lead: `${chair.name} is getting loud.`,
      title: "Nowhere is quieter.",
      detail: "The focus mask can cover some of it.",
    };
  }

  if (!best && seating)
    return {
      lead: `${SEATING_LABEL[seating]} in this room`,
      title: "None where you can talk.",
      detail: "Choose any seat to see the other places.",
    };
  if (!best)
    return {
      lead: "No place to talk.",
      title: "Every zone here is for quiet work.",
      detail: "Step outside for a call.",
    };
  return {
    lead:
      intent === "talk"
        ? "Best place to talk"
        : seating && !there && !before
          ? `${SEATING_LABEL[seating]} in this room`
          : "Best spot right now",
    title: best.name,
    detail: there
      ? `${stillness(there, history, now)}, around ${Math.round(there.dbLevel)} dB.`
      : before
        ? `${before.state} when measured ${minutesText(minutesSince(before.timestamp, now))} ago, around ${Math.round(before.dbLevel)} dB.`
        : "Nobody is listening there, so check before you sit.",
  };
}

function toneOf({ plan, readings, intent, best, seat }: Props) {
  const zone = findZone(plan, seat && readings[seat] ? seat : (best?.id ?? null));
  const state = zone && readings[zone.id]?.state;
  if (!state) return "brand";
  return TONE[zone.use === "group" && intent === "talk" ? "Quiet" : state];
}

export function Answer({ children, ...props }: Props & { children: React.ReactNode }) {
  const { lead, title, detail } = compose(props);
  return (
    <div
      className={`answer flex flex-wrap items-end justify-between gap-x-5 gap-y-4 p-4 sm:gap-y-5 sm:rounded-lg sm:p-6 short:p-3 ${toneOf(props)}`}
    >
      <div>
        <h1
          aria-live="polite"
          className="text-4xl leading-[1.02] title sm:text-5xl short:text-3xl"
        >
          <span className="block text-muted max-sm:text-xl max-sm:leading-tight">{lead}</span>
          {title}
        </h1>
        <p className="mt-1.5 text-muted sm:mt-3 sm:text-lg">{detail}</p>
      </div>
      {children}
    </div>
  );
}
