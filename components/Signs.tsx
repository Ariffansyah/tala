"use client";

import Link from "next/link";
import { RULE, sizeOf, type Plan, type Zone, type ZoneUse } from "@/lib/plan";
import { usePhoneOrigin } from "@/lib/useOrigin";
import { zoneBox } from "./FloorPlan";
import { Sheet, SHEET_MARGIN } from "./PlanSheet";
import { LogoMark } from "./Logo";
import { QrCode } from "./QrCode";
import { SiteFooter, SiteHeader } from "./Shell";

const AT = { left: "var(--left)", top: "var(--top)", width: "var(--width)", height: "var(--height)" };

const BAND: Record<ZoneUse, string> = {
  silent: "bg-floor-silent",
  quiet: "bg-floor-quiet",
  group: "bg-floor-group",
};

type PictureProps = { plan: Plan; here?: Zone; maxHeight: number };

function Picture({ plan, here, maxHeight }: PictureProps) {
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
            className={`absolute flex p-[1cqw] ${zone.y === 0 ? "items-end" : "items-start"}`}
            style={{ ...zoneBox(zone, size), ...AT }}
          >
            <span
              className={`px-[0.8cqw] py-[0.3cqw] text-[2.1cqw] leading-tight font-medium whitespace-nowrap ${here ? "bg-ink text-paper" : "bg-paper"}`}
            >
              {here ? "You are here" : zone.name}
            </span>
          </span>
        ))}
    </div>
  );
}

type CodeProps = { origin: string | null; path: string; label: string; className: string };

function Code({ origin, path, label, className }: CodeProps) {
  if (origin) return <QrCode text={origin + path} label={label} className={className} />;
  return (
    <span
      className={`grid aspect-square place-items-center border border-dashed border-edge p-[2cqw] text-center text-[1.9cqw] leading-tight text-muted ${className}`}
    >
      The code appears here once Tala runs on an https address
    </span>
  );
}

function Poster({ code, plan, origin }: { code: string; plan: Plan; origin: string | null }) {
  return (
    <article className="sign-sheet light-paper" aria-label="Sign for the entrance">
      <div className="flex h-full flex-col p-[7cqw]">
        <div>
          <h2 className="text-[13cqw] leading-[0.92] title">
            See where it&rsquo;s quiet.
          </h2>
          <p className="mt-[3cqw] max-w-[36ch] text-[3.2cqw] leading-snug">
            Scan the code before you pick a seat. The map shows how loud each zone is right now.
          </p>
        </div>
        <div className="my-auto py-[4cqw]">
          <Picture plan={plan} maxHeight={60} />
        </div>
        <div className="flex items-end justify-between gap-[5cqw]">
          <div>
            <p className="mb-[3cqw] flex items-center gap-[1.2cqw] text-[4cqw] leading-none title">
              <LogoMark className="h-[5cqw]" />
              Tala
            </p>
            <p className="font-mono text-[5.5cqw] leading-tight tracking-tight wrap-anywhere">
              {code}
            </p>
            <p className="mt-[2cqw] max-w-[40ch] text-[2.3cqw] leading-snug text-muted">
              Phones on the tables measure how loud a zone is. They do not record, and no sound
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
        <h2 className="text-[9cqw] leading-[0.95] title wrap-anywhere">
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
    <div className="flex min-h-dvh flex-col">
      <SiteHeader>
        <p className="min-w-0 py-2 text-sm wrap-anywhere">{code}</p>
        <nav aria-label="Room" className="ml-auto text-sm sm:ml-4">
          <Link href={`/room/${code}`} className="link inline-flex min-h-11 min-w-11 items-center justify-center">
            Map
          </Link>
        </nav>
      </SiteHeader>
      <main className="px-4 pt-6 pb-20 sm:px-8 sm:pt-8 print:p-0">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 print:hidden">
          <div>
            <h1 className="text-3xl leading-none title sm:text-5xl">
              Signs for the room
            </h1>
            <p className="mt-3 max-w-prose text-muted">
              {origin === null
                ? "This is how the signs look. The codes need an https address, and this address is not one. The README explains how to put Tala online."
                : "One poster for the entrance and one card for each zone, two to a page. Print on A4 and cut the cards apart."}
            </p>
          </div>
          {origin && (
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              Print {pairs.length + 1} pages
            </button>
          )}
        </div>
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
      </main>
      <SiteFooter />
    </div>
  );
}
