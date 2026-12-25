"use client";

import { hourLabel } from "@/lib/clock";
import { RULE, type Plan, type ZoneUse } from "@/lib/plan";
import { usePhoneOrigin } from "@/lib/useOrigin";
import { LogoMark } from "./Logo";
import { PrintPage } from "./PrintPage";
import { PrintStack } from "./PrintStack";
import { BAND, Code, HILLS, Picture } from "./Signs";

const STEPS = [
  ["Scan the code", "The room opens in your browser. No account and no app."],
  ["Read the name at the top", "That is the best seat right now. Choose Place to talk for a call or group work."],
  ["Tap a spot before you walk", "See how loud it is now, its last hour, and what is usual at this time."],
  ["Tap Sit here", "Start a study timer, or join people at your table who already run one."],
  ["Ask them for quiet", "The phone on that table shows a soft pulse. Nobody sees who asked."],
] as const;

const USES = Object.keys(RULE) as ZoneUse[];

export function Brochure({ code, plan }: { code: string; plan: Plan }) {
  const origin = usePhoneOrigin();
  const hours = plan.silentHours;
  return (
    <PrintPage
      code={code}
      print="brochure"
      origin={origin}
      title="Brochure for the room"
      about="One A4 sheet to hand out. Print it in landscape on both sides, flipped on the short edge, then fold it down the middle with the code on the front."
      action="Print brochure"
    >
      <div className="brochure mt-8">
        <article className="sign-sheet brochure-side light-paper" aria-label="Outside of the brochure">
          <section aria-label="Back" className="brochure-panel">
            <div className="flex h-full flex-col justify-between p-[9cqw]">
              <div>
                <h2 className="title text-[12cqw] leading-[0.95]">The sound stays on the phone.</h2>
                <p className="mt-[4cqw] text-[3.8cqw] leading-snug text-muted">
                  Phones on the tables measure how loud a spot is. They do not record, and no sound
                  leaves them.
                </p>
              </div>
              {origin && (
                <p className="border-t border-line pt-[4cqw] text-[3.8cqw] leading-snug">
                  Cannot scan the code? Open{" "}
                  <span className="font-bold wrap-anywhere">{origin.replace("https://", "")}</span>{" "}
                  and type the room code <span className="font-bold wrap-anywhere">{code}</span>.
                </p>
              )}
            </div>
          </section>
          <section aria-label="Front cover" className="brochure-panel brochure-cover">
            <div className="relative h-full">
              <PrintStack stacks={HILLS} className="absolute inset-x-0 top-0 h-[52cqw] w-full" />
              <div className="absolute inset-x-0 top-[43cqw] bottom-0 flex flex-col rounded-t-[5cqw] bg-paper p-[9cqw]">
                <h2 className="title text-[15.5cqw] leading-[0.9]">See where it’s quiet.</h2>
                <div className="mt-auto flex items-end justify-between gap-[5cqw]">
                  <div className="min-w-0">
                    <p className="title flex items-center gap-[1.5cqw] text-[6cqw] leading-none">
                      <LogoMark className="h-[7cqw]" />
                      Tala
                    </p>
                    <p className="mt-[4cqw] text-[3.6cqw] leading-snug text-muted">
                      Scan to open the live noise map of
                    </p>
                    <p className="title mt-[1cqw] text-[7cqw] leading-tight wrap-anywhere">{code}</p>
                  </div>
                  <Code
                    origin={origin}
                    path={`/room/${code}`}
                    label={`QR code for the room ${code}`}
                    className="w-[36cqw] shrink-0"
                  />
                </div>
              </div>
            </div>
          </section>
        </article>
        <article className="sign-sheet brochure-side light-paper" aria-label="Inside of the brochure">
          <section aria-label="The room" className="brochure-panel">
            <div className="flex h-full flex-col p-[9cqw]">
              <h2 className="title text-[12cqw] leading-none">The room</h2>
              <div className="my-auto py-[4cqw]">
                <Picture plan={plan} maxHeight={68} />
              </div>
              <ul className="grid gap-[2.5cqw] text-[3.8cqw] leading-tight">
                {USES.filter((use) => plan.zones.some((zone) => zone.use === use)).map((use) => (
                  <li key={use} className="flex items-center gap-[3cqw]">
                    <span
                      aria-hidden="true"
                      className={`size-[6cqw] rounded-[1.2cqw] border border-edge ${BAND[use]}`}
                    />
                    {RULE[use]}
                  </li>
                ))}
              </ul>
              {hours && (
                <p className="mt-[4cqw] border-t border-line pt-[3cqw] text-[3.8cqw] leading-snug">
                  Every zone is silent from {hourLabel(hours.from)} to {hourLabel(hours.to)}, every
                  day.
                </p>
              )}
            </div>
          </section>
          <section aria-label="Find your seat" className="brochure-panel">
            <div className="flex h-full flex-col p-[9cqw]">
              <h2 className="title text-[12cqw] leading-none">Find your seat</h2>
              <ol className="my-auto border-b border-line">
                {STEPS.map(([title, text], index) => (
                  <li
                    key={title}
                    className="grid grid-cols-[9cqw_1fr] gap-x-[3cqw] border-t border-line py-[2.6cqw]"
                  >
                    <span
                      aria-hidden="true"
                      className="title text-[10cqw] leading-[0.8] text-quiet tabular-nums"
                    >
                      {index + 1}
                    </span>
                    <div>
                      <h3 className="title text-[4.6cqw] leading-tight">{title}</h3>
                      <p className="mt-[0.6cqw] text-[3.3cqw] leading-snug text-muted">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </article>
      </div>
    </PrintPage>
  );
}
