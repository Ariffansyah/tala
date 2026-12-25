"use client";

import { RULE, sizeOf, type Plan, type Zone, type ZoneUse } from "@/lib/plan";
import { usePhoneOrigin } from "@/lib/useOrigin";
import { zoneBox } from "./FloorPlan";
import { LogoMark } from "./Logo";
import { Sheet, SHEET_MARGIN } from "./PlanSheet";
import { PrintPage } from "./PrintPage";
import { PrintStack } from "./PrintStack";
import { QrCode } from "./QrCode";

const AT = { left: "var(--left)", top: "var(--top)", width: "var(--width)", height: "var(--height)" };

export const BAND: Record<ZoneUse, string> = {
  silent: "bg-floor-silent",
  quiet: "bg-floor-quiet",
  group: "bg-floor-group",
};

export const HILLS = [
  { x: 52, y: 44, r: 62, rise: 0.82, state: "Quiet" },
  { x: 156, y: 30, r: 44, rise: 0.92, state: "Loud" },
] as const;

type PictureProps = { plan: Plan; here?: Zone; maxHeight: number };

export function Picture({ plan, here, maxHeight }: PictureProps) {
  const size = sizeOf(plan);
  const width = size.w + SHEET_MARGIN * 2;
  const height = size.h + SHEET_MARGIN * 2;
  return (
    <div
      className="relative mx-auto w-full"
      style={{ aspectRatio: width / height, maxWidth: `${(maxHeight * width) / height}cqw` }}
    >
      <svg
        viewBox={`${-SHEET_MARGIN} ${-SHEET_MARGIN} ${width} ${height}`}
        className="absolute inset-0 size-full"
        aria-hidden="true"
      >
        <Sheet plan={plan} layer="floor" upright={false} />
        <Sheet plan={plan} layer="drawing" upright={false} />
        {here && (
          <rect
            x={here.x + 0.12}
            y={here.y + 0.12}
            width={here.w - 0.24}
            height={here.h - 0.24}
            rx="0.5"
            className="fill-none stroke-ink"
            strokeWidth="0.3"
          />
        )}
      </svg>
      {plan.zones
        .filter((zone) => !here || zone.id === here.id)
        .map((zone) => (
          <span
            key={zone.id}
            className={`absolute flex p-[1cqw] ${zone.y === 0 ? "items-end" : "items-start"} ${here && zone.x > size.w / 2 ? "justify-end" : ""}`}
            style={{
              ...zoneBox(zone, size),
              ...AT,
              fontSize: `${here ? 2.1 : Math.min(2.1, maxHeight * 0.05)}cqw`,
            }}
          >
            <span
              className={`rounded-[0.8cqw] px-[1cqw] py-[0.5cqw] leading-tight font-bold ${here ? "bg-ink whitespace-nowrap text-paper" : "bg-paper break-words"}`}
            >
              {here ? "You are here" : zone.name}
            </span>
          </span>
        ))}
    </div>
  );
}

type CodeProps = { origin: string | null; path: string; label: string; className: string };

export function Code({ origin, path, label, className }: CodeProps) {
  if (origin) return <QrCode text={origin + path} label={label} className={className} />;
  return (
    <span
      className={`grid aspect-square place-items-center rounded-md border border-dashed border-edge p-[2cqw] text-center text-[1.9cqw] leading-tight text-muted ${className}`}
    >
      The code appears here once Tala runs on an https address
    </span>
  );
}

function Poster({ code, plan, origin }: { code: string; plan: Plan; origin: string | null }) {
  return (
    <article className="sign-sheet light-paper relative" aria-label="Sign for the entrance">
      <PrintStack stacks={HILLS} className="absolute inset-x-0 top-0 h-[36cqw] w-full" />
      <div className="absolute inset-x-0 top-[28cqw] bottom-0 flex flex-col rounded-t-[4cqw] bg-paper px-[7cqw] pt-[7cqw] pb-[6cqw]">
        <h2 className="title text-[13.5cqw] leading-[0.9]">See where it’s quiet.</h2>
        <p className="mt-[3cqw] max-w-[36ch] text-[3.2cqw] leading-snug">
          Scan the code before you pick a seat. The map shows how loud each spot is right now.
        </p>
        <div className="my-auto py-[2cqw]">
          <Picture plan={plan} maxHeight={33} />
        </div>
        <div className="flex items-end justify-between gap-[5cqw]">
          <div>
            <p className="title mb-[1.5cqw] flex items-center gap-[1.2cqw] text-[4cqw] leading-none">
              <LogoMark className="h-[5cqw]" />
              Tala
            </p>
            <p className="title text-[7cqw] leading-tight wrap-anywhere">{code}</p>
            <p className="mt-[1cqw] max-w-[40ch] text-[2.3cqw] leading-snug text-muted">
              Phones on the tables measure how loud a spot is. They do not record, and no sound
              leaves them.
            </p>
          </div>
          <Code
            origin={origin}
            path={`/room/${code}`}
            label={`QR code for the room ${code}`}
            className="w-[26cqw] shrink-0"
          />
        </div>
      </div>
    </article>
  );
}

type CardProps = { code: string; plan: Plan; zone: Zone; origin: string | null };

function Card({ code, plan, zone, origin }: CardProps) {
  return (
    <section aria-label={`Sign for ${zone.name}`} className="flex flex-1 flex-col p-[6cqw]">
      <div className={`-mx-[6cqw] -mt-[6cqw] px-[6cqw] pt-[5cqw] pb-[3.5cqw] ${BAND[zone.use]}`}>
        {/* Two cards with long names in the large size do not fit on one page. */}
        <h2
          className={`title leading-[0.92] wrap-anywhere ${zone.name.length > 16 ? "text-[6.5cqw]" : "text-[10cqw]"}`}
        >
          {zone.name}
        </h2>
        <p className="mt-[1.5cqw] text-[3.4cqw] leading-tight">{RULE[zone.use]}</p>
      </div>
      <div className="mt-auto flex items-end justify-between gap-[6cqw] pt-[3cqw]">
        <div className="w-[46cqw]">
          <Picture plan={plan} here={zone} maxHeight={32} />
        </div>
        <div className="flex w-[30cqw] flex-col items-end text-right">
          <p className="mb-[2cqw] text-[2.4cqw] leading-snug">
            Scan to see how quiet it is here, or to ask for quiet without a name.
          </p>
          <Code
            origin={origin}
            path={`/room/${code}?zone=${zone.id}`}
            label={`QR code for ${zone.name}`}
            className="w-[24cqw]"
          />
        </div>
      </div>
    </section>
  );
}

export function Signs({ code, plan }: { code: string; plan: Plan }) {
  const origin = usePhoneOrigin();
  const pairs = Array.from({ length: Math.ceil(plan.zones.length / 2) }, (_, index) =>
    plan.zones.slice(index * 2, index * 2 + 2)
  );
  return (
    <PrintPage
      code={code}
      print="signs"
      origin={origin}
      title="Signs for the room"
      about="One poster for the entrance and one card for each zone, two to a page. Print on A4 and cut the cards apart."
      action={`Print ${pairs.length + 1} pages`}
    >
      <div className="signs mt-8">
        <Poster code={code} plan={plan} origin={origin} />
        {pairs.map((pair) => (
          <article key={pair[0].id} className="sign-sheet light-paper">
            <div className="flex h-full flex-col divide-y divide-dashed divide-edge">
              {pair.map((zone) => (
                <Card key={zone.id} code={code} plan={plan} zone={zone} origin={origin} />
              ))}
              {pair.length === 1 && <div className="flex-1" />}
            </div>
          </article>
        ))}
      </div>
    </PrintPage>
  );
}
