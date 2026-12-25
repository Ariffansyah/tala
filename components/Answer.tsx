import { hourLabel, minutesText } from "@/lib/clock";
import { usualSpot, type History } from "@/lib/history";
import { findZone, SEATING_LABEL, type Plan, type Seating, type Zone } from "@/lib/plan";
import { liveCount, RANK, type Intent, type ZoneReadings } from "@/lib/readings";
import { minutesSince } from "./FloorPlan";
import { Lead } from "./Lead";
import { stillness } from "./ZonePanel";

type Props = {
  plan: Plan;
  readings: ZoneReadings;
  earlier: ZoneReadings;
  settled: boolean;
  intent: Intent;
  seating: Seating | null;
  best: Zone | undefined;
  allFull: boolean;
  seat: string | null;
  history: History | null;
  now: number;
};

function compose(props: Props) {
  const { plan, readings, earlier, settled, intent, seating, best, seat, history, now } = props;
  const hour = new Date(now).getHours();
  const usual = history && now > 0 ? usualSpot(plan, history.week, hour) : null;
  if (liveCount(plan, readings) + liveCount(plan, earlier) === 0) {
    if (!settled)
      return { title: "Looking for phones.", detail: "Each one reports every two seconds." };
    if (usual && intent === "focus")
      return {
        title: usual.zone.name,
        detail: `is usually the quietest around ${hourLabel(hour)}, near ${Math.round(usual.avgDb)} dB. Nobody is listening right now.`,
      };
    return {
      title: "Nobody is listening yet.",
      detail: "Tap the spot you are in on the map, then choose Listen from here.",
    };
  }

  const chair = findZone(plan, seat);
  const here = chair && readings[chair.id];
  const there = best && readings[best.id];
  const before = best && earlier[best.id];
  if (chair && here) {
    if (here.state === "Quiet" || chair.use === "group")
      return {
        title: here.state === "Quiet" ? "It’s quiet at your seat." : "Talking is fine here.",
        detail: `${chair.name}. ${stillness(here, history, now)}.`,
      };
    if (best && there && RANK[there.state] < RANK[here.state])
      return {
        title: `Try ${best.name}.`,
        detail: `${chair.name} is getting loud. Over there: ${stillness(there, history, now).toLowerCase()}, ${Math.round(there.dbLevel)} dB.`,
      };
    return {
      title: "Nowhere is quieter.",
      detail: `${chair.name} is getting loud. The focus mask can cover some of it.`,
    };
  }

  if (!best && seating)
    return {
      title: "None where you can talk.",
      detail: `${SEATING_LABEL[seating]} here are for quiet work. Choose any seat to see other places.`,
    };
  if (!best)
    return {
      title: "No place to talk.",
      detail: "Every spot here is for quiet work. Step outside for a call.",
    };
  const lead = props.allFull
    ? "is the calmest, but people say every spot is full."
    : intent === "talk"
      ? "is the best place to talk."
      : "is the best seat right now.";
  return {
    title: best.name,
    detail: there
      ? `${lead} ${stillness(there, history, now)}, ${Math.round(there.dbLevel)} dB.`
      : before
        ? `${lead} ${before.state} ${minutesText(minutesSince(before.timestamp, now))} ago, ${Math.round(before.dbLevel)} dB.`
        : "fits, but nobody is listening there. Check before you sit.",
  };
}

export function Answer({ children, ...props }: Props & { children: React.ReactNode }) {
  const { title, detail } = compose(props);
  return (
    <div className="grid gap-4 lg:flex lg:flex-wrap lg:items-end lg:justify-between lg:gap-x-8 short:grid">
      {/* Only the title is announced. The detail holds the decibels, which change every two seconds. */}
      <p className="sr-only" role="status">
        {title}
      </p>
      <div className="lg:max-w-[34rem]">
        <Lead
          as="h1"
          title={title}
          className="text-[1.625rem] leading-[1.25]! sm:text-3xl short:text-xl"
        >
          {detail}
        </Lead>
      </div>
      {children}
    </div>
  );
}
