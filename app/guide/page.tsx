import type { Metadata } from "next";
import Link from "next/link";
import { ExampleMap } from "@/components/ExampleMap";
import { GuideBack } from "@/components/GuideBack";
import { SiteFooter, SiteHeader } from "@/components/Shell";

export const metadata: Metadata = {
  title: "How to use Tala",
  description: "Read the map, find a quiet seat, leave a phone on a table, or run a room.",
};

type Item = readonly [title: string, text: string];

const PARTS = [
  ["map", "Read the map"],
  ["seat", "Find a seat"],
  ["phone", "Leave a phone on a table"],
  ["owner", "Run a room"],
  ["trouble", "When something looks wrong"],
] as const;

const SEAT: Item[] = [
  ["Open the room", "Scan the code on a sign, or type the room code on the start page and choose Join Room."],
  ["Read the name at the top", "That is the best spot right now. Switch to Place to talk for a call or group work, or pick a kind of seat, such as computers, under Options."],
  ["Compare before you walk", "Tap a zone for its last hour and what is usual at this time. List, under Options, puts every zone in order, quietest first."],
  ["Or say what you need", "Type it in the bar at the bottom, such as two hours at a computer tomorrow, or it is too loud here. Tala finds the place, checks you in, starts the timer or turns on the mask. The bar shows when the room’s server has a helper set up. What you type goes to Groq, an AI service."],
  ["Tap Sit here when you sit down", "Your dot appears on the map. It sends your zone and nothing else, and it goes when you close the page. On a phone, My seat opens."],
  ["Set the timer if you want one", "It runs 25 or 50 minutes, then shows how much of that time was quiet. Add it to your log to keep it on this device."],
  ["Leave the phone beside your book", "Open the study view. It shows the time in large numbers, keeps the screen on, and changes colour when voices rise, so one glance is enough."],
];

const SEAT_MORE: Item[] = [
  ["It got loud around you", "Choose Ask them for quiet, in the zone or in the study view. The phone on that table shows a soft pulse. Nobody sees who asked."],
  ["You want that spot, but later", "Choose Tell me when it’s quiet and keep the page open. Tala speaks up after 2 calm minutes."],
  ["You cannot move", "Put on headphones and turn on the focus mask. It rises when your zone gets loud, in one of three sounds."],
  ["You are coming another day", "Plan a visit, under Best times on a phone, names the zone and the hours that are usually quietest on that day."],
  ["A friend is on the way", "Share this spot sends a link that opens on the zone you picked."],
];

const PHONE: Item[] = [
  ["Open the zone on the spare phone", "Scan the code on that table’s card, or open the room and tap the zone the phone will sit in."],
  ["Choose Listen from here", "Allow the microphone when the browser asks. One phone per zone is enough."],
  ["Set what quiet means", "While the room is quiet, press The room is quiet now. Microphones differ, and the phone remembers this."],
  ["Plug it in and leave the page open", "Show table sign turns the phone into a small sign. The page keeps the screen on."],
];

const OWNER: Item[] = [
  ["Create the room", "Name it on the start page and choose Create Room. That browser is now the owner."],
  ["Match the plan to the real room", "At the front desk, choose Edit plan. Start from the nearest layout, then move zones, walls and furniture."],
  ["Put a phone in each zone", "The front desk shows a code for every zone and lists which phones are listening."],
  ["Open the room screen", "It is at the front desk. Put it on a projector or an old tablet. It warms up when talk goes on where it should not."],
  ["Print the signs and the brochure", "Choose Print at the front desk. You get one poster for the entrance and one card for each zone, on A4. The brochure is one folded sheet for visitors, with the code, the plan and how to find a seat."],
  ["Copy the owner link", "Keep it somewhere safe. It is the only way to run this room from another device."],
];

const OWNER_MORE: Item[] = [
  ["Focus rounds", "The whole room works in silence for 25 or 50 minutes, then takes a break together."],
  ["Silent hours", "Every zone turns silent between two hours, every day."],
  ["Message to the room", "One line above the map and on the room screen."],
  ["Does the plan fit the room?", "After two hours of readings, Tala points out zones whose rule does not match what happens there."],
];

const TROUBLE: Item[] = [
  ["There is no code to scan", "Phones only open a microphone on an address that starts with https. Tala hides the codes until it runs on one."],
  ["The microphone is blocked", "Allow it from the icon beside the page address, or in the phone’s privacy settings. Then choose Listen from here again."],
  ["No sound is arriving", "The microphone is muted, or another app is using it."],
  ["The numbers look too high or too low", "Wait for a quiet moment and press The room is quiet now on that phone. Decibels stay approximate, because browsers do not give calibrated levels."],
  ["A zone went dashed", "Its phone stopped. The battery may be empty, or the page was closed. The front desk names the zone."],
  ["You have only one phone", "Below the map, open Add a phone and choose Walk the room. It leads you from zone to zone and measures each for 15 seconds."],
];

function Steps({ items }: { items: readonly Item[] }) {
  return (
    <ol className="mt-8 border-b border-line">
      {items.map(([title, text], index) => (
        <li
          key={title}
          className="grid grid-cols-[2rem_1fr] gap-x-3 border-t border-line py-4 sm:grid-cols-[3rem_1fr]"
        >
          <span aria-hidden="true" className="title text-2xl leading-none text-quiet tabular-nums">
            {index + 1}
          </span>
          <div className="grid gap-x-8 gap-y-1 md:grid-cols-[2fr_3fr]">
            <h3 className="text-lg leading-snug font-medium">{title}</h3>
            <p className="max-w-prose text-muted">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Cases({ items }: { items: readonly Item[] }) {
  return (
    <dl className="mt-6 grid gap-x-12 gap-y-6 sm:grid-cols-2">
      {items.map(([title, text]) => (
        <div key={title}>
          <dt className="font-medium">{title}</dt>
          <dd className="mt-1 max-w-prose text-muted">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

type PartProps = { part: (typeof PARTS)[number]; about: string; children: React.ReactNode };

function Part({ part: [id, title], about, children }: PartProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6">
      <h2
        id={`${id}-title`}
        className="text-3xl leading-none title sm:text-5xl"
      >
        {title}
      </h2>
      <p className="mt-4 max-w-prose text-lg text-muted">{about}</p>
      {children}
    </section>
  );
}

export default function GuidePage() {
  const [map, seat, phone, owner, trouble] = PARTS;
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader back={<GuideBack />} />
      <main className="guide px-4 pt-10 pb-24 sm:px-8 sm:pt-14">
        <div className="guide-index brand rounded-lg p-5 sm:p-6">
          <h1 className="text-4xl leading-none title sm:text-5xl">
            How to use Tala
          </h1>
          <nav aria-label="On this page" className="mt-6">
            <ul className="border-b border-line">
              {PARTS.map(([id, title]) => (
                <li key={id} className="border-t border-line">
                  <a href={`#${id}`} className="flex min-h-11 items-center hover:underline">
                    {title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="grid min-w-0 gap-20 sm:gap-28">
          <Part
            part={map}
            about="Each ring is a step up in how strong the voices are, like height lines on a hiking map. Tap a zone to see what its marks mean."
          >
            <div className="mt-8">
              <ExampleMap />
            </div>
          </Part>
          <Part part={seat} about="No account and no app. The room opens in the browser.">
            <Steps items={SEAT} />
            <div className="mt-10 rounded-lg bg-surface p-5 sm:p-8">
              <h3 className="text-xl font-medium">Then, if you need it</h3>
              <Cases items={SEAT_MORE} />
            </div>
          </Part>
          <Part
            part={phone}
            about="A phone on the table measures how loud its zone is. It never records, and no sound leaves it."
          >
            <Steps items={PHONE} />
          </Part>
          <Part part={owner} about="For the person who looks after the library, lab or study room.">
            <Steps items={OWNER} />
            <div className="mt-10 rounded-lg bg-surface p-5 sm:p-8">
              <h3 className="text-xl font-medium">Also at the front desk</h3>
              <Cases items={OWNER_MORE} />
            </div>
            <Link href="/#room-code" className="btn btn-primary mt-10">
              Create a room
            </Link>
          </Part>
          <Part part={trouble} about="What it means, and what to do about it.">
            <Cases items={TROUBLE} />
          </Part>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
