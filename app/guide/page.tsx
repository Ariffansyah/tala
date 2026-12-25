import type { Metadata } from "next";
import Link from "next/link";
import { ExampleMap } from "@/components/ExampleMap";
import { GuideBack } from "@/components/GuideBack";
import { Lead } from "@/components/Lead";
import { Page } from "@/components/Shell";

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
  ["Open the room", "Scan the code on a sign, or type the room code on the start page and choose Join room."],
  ["Read the name at the top", "That is the best seat right now. Spots that people marked as full are skipped. Choose Place to talk for a call or group work, or pick a kind of seat, such as computers, under Options."],
  ["Compare before you walk", "Tap a spot for its last hour and what is usual at this time. List, under Options, puts every spot in order, quietest first."],
  ["Tap Sit here when you sit down", "Your dot appears on the map, and My seat opens. The room sees the spot, your timer if you start one, and how many seats you say are left. It never sees a name, and all of it goes when you leave or close the page."],
  ["Say how many seats are left", "Tap Plenty, A few or Full. The next person sees it on the map."],
  ["Start the timer", "Pick 25 or 50 minutes per round. If someone at your spot already runs a timer, choose Join them to work and take breaks at the same time."],
  ["Leave the phone beside your book", "Open the study view. It shows the time in large numbers, keeps the screen on, and changes colour when voices rise, so one glance is enough."],
];

const SEAT_MORE: Item[] = [
  ["It got loud around you", "Tap your spot and choose Ask them for quiet, or do it in the study view. The phone on that table shows a soft pulse. Nobody sees who asked."],
  ["You want that spot, but later", "Tap the spot, choose Tell me when it’s quiet, and keep the page open. Tala speaks up after 2 calm minutes."],
  ["You cannot move", "Put on headphones and turn on the focus mask in My seat. It rises when your spot gets loud, in one of three sounds."],
  ["You are coming another day", "Best times shows the usual hours, and Plan a visit names the spot and the quietest stretch on that day."],
  ["You want to see how you study", "My seat charts your week: minutes per day, how much of it was quiet, a daily goal, and where you focus best. It stays on your device."],
  ["You would rather just say it", "Open Ask and type what you need, such as two hours at a computer tomorrow. It shows when the room’s server has a helper set up. What you type goes to Groq, an AI service."],
];

const PHONE: Item[] = [
  ["Open the spot on the spare phone", "Scan the code on that table’s card, or open the room and tap the spot the phone will sit in."],
  ["Choose Listen from here", "Allow the microphone when the browser asks. One phone per spot is enough."],
  ["Set what quiet means", "While the room is quiet, press The room is quiet now. Microphones differ, and the phone remembers this."],
  ["Plug it in and leave the page open", "Show table sign turns the phone into a small sign. The page keeps the screen on."],
];

const OWNER: Item[] = [
  ["Create the room", "Name it on the start page and choose Create a room. That browser is now the owner."],
  ["Save the owner link", "Tala has no accounts, so this link is what proves the room is yours. Choose Copy owner link on the card that appears, and paste it somewhere private, such as a note to yourself. Anyone who opens it can change the room."],
  ["Match the plan to the real room", "At the front desk, choose Edit the plan. Start from the nearest layout, then move zones, walls and furniture."],
  ["Put a phone in each zone", "The front desk shows a code for every zone and lists which phones are listening."],
  ["Open the room screen", "It is in the menu at the top. Put it on a projector or an old tablet. Its paper hills grow and warm where people talk."],
  ["Print the signs and the brochure", "Choose Print at the front desk. You get one poster for the entrance and one card for each zone, on A4. The brochure is one folded sheet for visitors, with the code, the plan and how to find a seat."],
];

const OWNER_MORE: Item[] = [
  ["Focus rounds", "The whole room works in silence for 25 or 50 minutes, then takes a break together."],
  ["Silent hours", "Every zone turns silent between two hours, every day."],
  ["Message to the room", "One line above the map and on the room screen."],
  ["Does the plan fit the room?", "After two hours of readings, Tala points out zones whose rule does not match what happens there."],
];

const TROUBLE: Item[] = [
  ["You own a room and changed browser", "Open your owner link in the new browser, and the front desk opens there. If you have no link yet, go to the old browser, open the front desk, then Hand it over, and choose Copy owner link."],
  ["You lost the owner link", "Copy it again in any browser that still opens the front desk. If none does, Tala cannot give the link back, and you need to create a new room."],
  ["There is no code to scan", "Phones only open a microphone on an address that starts with https. Tala hides the codes until it runs on one."],
  ["The microphone is blocked", "Allow it from the icon beside the page address, or in the phone’s privacy settings. Then choose Listen from here again."],
  ["No sound is arriving", "The microphone is muted, or another app is using it."],
  ["The numbers look too high or too low", "Wait for a quiet moment and press The room is quiet now on that phone. Decibels stay approximate, because browsers do not give calibrated levels."],
  ["A spot turned grey", "Its phone stopped. The battery may be empty, or the page was closed. The front desk names the zone."],
  ["You have only one phone", "Below the map, open Add a phone and choose Walk the room. It leads you from zone to zone and measures each for 15 seconds."],
];

function Steps({ items }: { items: readonly Item[] }) {
  return (
    <ol className="mt-6">
      {items.map(([title, text], index) => (
        <li
          key={title}
          className="grid grid-cols-[1.75rem_1fr] border-t border-line py-4 last:border-b sm:grid-cols-[2.5rem_1fr]"
        >
          <span
            aria-hidden="true"
            className="text-lg font-bold text-quiet tabular-nums"
          >
            {index + 1}
          </span>
          <Lead as="h3" title={`${title}.`} className="max-w-prose text-lg tracking-normal">
            {text}
          </Lead>
        </li>
      ))}
    </ol>
  );
}

function Cases({ items }: { items: readonly Item[] }) {
  return (
    <dl className="mt-5 grid gap-x-12 gap-y-6 sm:grid-cols-2">
      {items.map(([title, text]) => (
        <div key={title}>
          <dt className="font-bold">{title}</dt>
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
      <Lead id={`${id}-title`} title={`${title}.`} className="sm:text-3xl">
        {about}
      </Lead>
      {children}
    </section>
  );
}

export default function GuidePage() {
  const [map, seat, phone, owner, trouble] = PARTS;
  return (
    <Page back={<GuideBack />}>
      <div className="guide">
        <div className="guide-index">
          <h1 className="title text-3xl leading-tight">How to use Tala</h1>
          <nav aria-label="On this page" className="mt-5">
            <ul>
              {PARTS.map(([id, title]) => (
                <li key={id} className="border-t border-line last:border-b">
                  <a
                    href={`#${id}`}
                    className="flex min-h-12 items-center font-bold hover:underline active:text-muted"
                  >
                    {title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <Link href="/sample" className="btn btn-big btn-primary mt-5 w-full">
            Try it in a sample room
          </Link>
        </div>
        <div className="grid min-w-0 gap-20 sm:gap-28">
          <Part
            part={map}
            about="Each spot is a stack of paper. More sheets mean stronger voices, and the colour goes from teal through amber to red. Tap a spot to see what its marks mean."
          >
            <div className="mt-6">
              <ExampleMap />
            </div>
          </Part>
          <Part part={seat} about="No account and no app. The room opens in the browser.">
            <Steps items={SEAT} />
            <h3 className="mt-12 text-xl font-extrabold">Then, if you need it</h3>
            <Cases items={SEAT_MORE} />
          </Part>
          <Part
            part={phone}
            about="A phone on the table measures how loud its spot is. It never records, and no sound leaves it."
          >
            <Steps items={PHONE} />
          </Part>
          <Part part={owner} about="For the person who looks after the library, lab or study room. Visitors can look around, but only the owner can change the map.">
            <Steps items={OWNER} />
            <h3 className="mt-12 text-xl font-extrabold">Also at the front desk</h3>
            <Cases items={OWNER_MORE} />
            <Link href="/#room-code" className="btn btn-big btn-primary mt-10">
              Create a room
            </Link>
          </Part>
          <Part part={trouble} about="What it means, and what to do about it.">
            <Cases items={TROUBLE} />
          </Part>
        </div>
      </div>
    </Page>
  );
}
