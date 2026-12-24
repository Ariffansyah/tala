import { hourLabel, minutesText } from "@/lib/clock";
import { usualSpot, type History } from "@/lib/history";
import { findZone, type Plan, type Zone } from "@/lib/plan";
import { liveCount, RANK, type Intent, type ZoneReadings } from "@/lib/readings";
import { minutesSince } from "./FloorPlan";
import { stillness } from "./ZonePanel";

type Props = {
  plan: Plan;
  readings: ZoneReadings;
  earlier: ZoneReadings;
  settled: boolean;
  intent: Intent;
  best: Zone | undefined;
  seat: string | null;
  history: History | null;
  now: number;
};

function compose(props: Props) {
  const { plan, readings, earlier, settled, intent, best, seat, history, now } = props;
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

  if (!best)
    return {
      lead: "No place to talk.",
      title: "Every zone here is for quiet work.",
      detail: "Step outside for a call.",
    };
  return {
    lead: intent === "focus" ? "Best spot right now" : "Best place to talk",
    title: best.name,
    detail: there
      ? `${stillness(there, history, now)}, around ${Math.round(there.dbLevel)} dB.`
      : before
        ? `${before.state} when measured ${minutesText(minutesSince(before.timestamp, now))} ago, around ${Math.round(before.dbLevel)} dB.`
        : "Nobody is listening there, so check before you sit.",
  };
}

export function Answer(props: Props) {
  const { lead, title, detail } = compose(props);
  return (
    <div>
      <h1
        aria-live="polite"
        className="text-3xl leading-[1.02] font-medium tracking-[-0.03em] sm:text-5xl"
      >
        <span className="block text-muted">{lead}</span>
        {title}
      </h1>
      <p className="mt-3 text-lg text-muted">{detail}</p>
    </div>
  );
}
