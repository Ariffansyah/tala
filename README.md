<img src="public/logo.svg" alt="Tala" height="48">

# Tala

A live noise map for libraries, coding labs, and shared study rooms. Spare phones sit on the tables and measure how loud it is. Everyone else sees where it is quiet right now. Audio is never recorded, stored, or sent.

Built for Cosmo Hacks 2026, Tech for Student & Community Life.

Nothing in a real room is simulated. Every reading comes from a microphone that is listening right now, or from an average that one saved earlier. Made-up readings appear in three places, and each says so: the sample room, the examples on the start page, and the example map in the guide.

| Route | What it is for |
| --- | --- |
| `/` | Create or join a room, play through an example day, or let the page listen to the room you are in. That reading stays in the browser. |
| `/sample` | A whole room with made-up readings and people. It needs no code, phone, microphone or database, and nothing you do there leaves the browser, except a question you type into Ask Tala. |
| `/guide` | How to use Tala: read the map, find a seat, leave a phone, run a room, and fix common problems. |
| `/room/[code]` | The live floor plan or a ranked list: best seat, seats left, study timer, study week, last hour per zone, visit planner, focus mask, silent nudge, and quiet hours. |
| `/room/[code]/kiosk` | The room screen for a projector or an old tablet. |
| `/room/[code]/walk` | Fill the whole map with one phone. It leads you from zone to zone and measures each for 15 seconds. |
| `/room/[code]/desk` | The front desk, for the room's owner: floor plan, phones, focus rounds, silent hours, and a message to the room. |
| `/room/[code]/signs` | A poster for the entrance and a card for each table, with QR codes, ready to print on A4. |
| `/room/[code]/brochure` | A brochure for visitors with the room's QR code, its plan, and how to find a seat. One A4 sheet, printed on both sides and folded once. |

## What it does

Tala looks like cut paper. Each zone is a stack of sheets: a higher stack is a louder table, and the colour goes from teal while it is quiet, through amber at a murmur, to red when it is loud. The floor of a zone shows its house rule: blue for no talking, pale green for low voices, cream for group work. A dark label marks the best seat. `lib/paper.ts` draws the paper with WebGL, and with flat shapes where WebGL is missing.

For someone looking for a seat:

- The map names the best spot for quiet work, or a place to talk. When no phone is listening, it uses readings from the last 30 minutes, drawn in grey paper and marked with their age, then the zone that is usually quietest at this hour.
- Ask Tala takes a plain sentence, such as "sit me somewhere calm for 50 minutes" or "it is too loud here", and does it: finds a seat, checks you in, starts the timer or the mask, watches a zone, or plans a visit. Asking other people for quiet waits for you to press a button.
- Pick a kind of seat, such as computers or closed pods, and the best spot is chosen among those. List shows every zone in order, quietest first. Both are under Options.
- A zone says when it is getting louder or quieter, and how loud it usually is at this hour.
- Plan a visit takes a day and a length, and names the zones and hours that are usually quietest. It uses that weekday when it has enough readings, and every day when it does not.
- Sit here puts a dot on the map. Dots are people who checked in and still have the page open.
- Seats left: tap Plenty, A few or Full at your seat. Everyone sees it on the map, and the best seat skips a full spot. It goes away when you leave, or after an hour.
- Tell me when it's quiet speaks up after a loud zone has been calm for 2 minutes. Share this spot sends a friend a link that opens on that zone.
- The study timer runs rounds of 25 or 50 minutes with breaks. When people at your table already run one, Join them puts you on the same clock, breaks included. The timer keeps running through a reload.
- Your study week charts the minutes of each day, how many of them were quiet, a daily goal, and where you focus best. Finished rounds are added by themselves.
- The study view is for a phone lying beside a book: large time, the screen stays on where the browser allows it, and the whole screen changes colour when voices rise at your seat. It works upright and on its side.
- On a phone the room has tabs in reach of a thumb: Find, My seat, Best times, and Ask. Swipe a zone down, or press back, to close it.
- The focus mask covers voices with a deep, even, or bright sound, and rises when your zone gets loud.
- Ask them for quiet shows a message on the phone at one table. The silent nudge goes to the whole room. Neither says who asked.
- The start page lists the rooms you have visited, quietest first.

For the phone on a table: it buzzes after 20 seconds of talk where talk is not allowed, warns when its battery is low, and offers to listen again after a reload. Tala can be added to the home screen.

For the owner, at the front desk:

- See which zones have a phone listening, get a warning when one stops, and get a QR code that opens the room on one zone.
- Run focus rounds of 25 or 50 minutes. Every low-voice zone turns silent, the room screen counts down, and talking is fine in the breaks.
- Set daily silent hours, or show a message on the map and the room screen.
- Read where the plan and the measurements disagree, and change that rule with one button.
- Download the averages as a spreadsheet.

## Run it

```sh
pnpm install
cp .env.example .env.local
pnpm dev
```

The start page and the sample room work without any setup. Real rooms need Supabase:

1. Create a free Supabase project.
2. Run `supabase/schema.sql` in the SQL editor.
3. In Realtime settings, turn off public access. Tala only uses private channels.
4. Fill in `.env.local` and restart. Newer projects have no `anon` or `service_role` key. Put the publishable key in `NEXT_PUBLIC_SUPABASE_ANON_KEY` and the secret key in `SUPABASE_SERVICE_ROLE_KEY`.

When you update Tala, run `supabase/schema.sql` again before you deploy. It can run any number of times and keeps your rooms. Then reload the page on every phone that is listening.

Keep the secret key out of chats and commits. It can read and change everything in the project.

Ask Tala is optional. Create a key at [console.groq.com](https://console.groq.com/keys), put it in `GROQ_API_KEY`, and restart. Without a key Ask does not appear and everything else works the same.

## Put it online

Browsers only open a microphone on `https` or `localhost`, so a phone cannot listen on an address like `http://192.168.1.20:3000`. There are two ways to get an https address:

- Import the project in Vercel, add the same variables, and deploy. Redeploy after changing them.
- For one afternoon, run `pnpm build && pnpm start` and point a tunnel at it, for example `cloudflared tunnel --url http://localhost:3000`. The address is new each time.

Supabase pauses a free project after about a week without traffic. To keep it awake, have a scheduler such as [cron-job.org](https://cron-job.org) open `https://your-address/api/ping` once a day. It answers `{"ok":true}`, or an error status when the database does not answer.

The build downloads the title font from Google Fonts, so build with an internet connection. Visitors get the font from your own site.

Open Tala on that address and the QR codes for phones appear.

## Set up a room

1. Create a room on the start page. That browser becomes the owner. Copy the owner link from the card that appears and keep it somewhere private: it is the only way to run the room from another browser, and it cannot be recovered.
2. Open the front desk, choose Edit the plan, and match the plan to the real room. See below.
3. At the front desk, show the code of a zone and scan it with the phone you want to leave there. Choose Listen from here and allow the microphone. Plug the phone in and leave the page open. Repeat for each zone.
4. When the room is quiet, press The room is quiet now on each phone. Microphones differ, so this sets the quiet moment to 40 dB on every table. The phone remembers it.
5. Open the room screen on the projector, and print the signs and the brochure.

With a single phone, open Add a phone below the map and choose Walk the room instead of steps 3 and 4.

## Match the plan to your room

The plan editor has two views.

- **Zones**: up to 12 areas that people would recognise, each with a name, a house rule, and furniture that fills it by itself.
- **Room and furniture**: the size of the room, from 10 by 8 to 36 by 24 meters, and up to 60 pieces. Doors and windows snap to the nearest wall. Closed areas are not part of the room: put one in a corner for an L shape, or use it for a storeroom. Furniture can be moved, resized, turned, and copied. Clear the automatic furniture to place every piece yourself.

Walls are straight, and pieces turn in quarter turns. Print the signs and the brochure again after changing the plan.

## How it decides

- `lib/engine.ts` reads an `AnalyserNode` (FFT 2048) every 50 ms. `lib/loudness.ts` turns that into the A-weighted level a sound meter shows, and the level between 300 Hz and 3 kHz, where voices are.
- `lib/classifier.ts` looks at the last 15 seconds and takes the level that was reached for at least 3 of them. A clap, a cough, or a chair scrape is over too soon to count. A conversation gets there with its pauses. Steady sound such as ventilation is taken out of the voice level, so a room with a fan can still read Quiet.
- `lib/readings.ts` compares each zone with its house rule. Talk in a group zone never warms the room screen. Talk in a quiet zone does after 20 seconds. `lib/rules.ts` swaps the house rules during silent hours and focus rounds, and puts them back afterwards.
- `lib/history.ts` turns the saved minutes into quiet hours, the usual quietest zone, the timer's report, and the front desk's advice. An hour counts once it has 10 measured minutes, and advice needs 2 hours of readings from that zone. A trend compares the last 5 minutes with the 10 before, and speaks up at a difference of 4 dB.
- `lib/ask.ts` describes the room to a language model on Groq and accepts only a fixed list of steps back. The model picks the steps. The app does them, and fills in every place, time and decibel itself, so a wrong guess cannot show up as a measurement. A question takes one request.
- The limits were checked on seven recorded conversations and 56 recorded room noises, from the AMI corpus, Wikimedia Commons, and ESC-50.
- Decibels stay approximate, because browsers do not expose calibrated levels.

## Who can do what

- Anyone with the room code can view the room, take a seat, place a phone, walk the room, and send a nudge.
- Only the owner link can change the floor plan, focus rounds, silent hours, and the message. The server stores a hash of its key.
- Tables are closed to the public key. All reads and writes go through route handlers that validate input.
- A change to the room is refused when someone else changed the room since that page last loaded it, so two owners cannot undo each other's work unseen.
- History keeps at most one average per zone per minute. The server sends one nudge every 20 seconds, enforced in Postgres.
- Readings, nudges and changes to the room only arrive through the server. The room's channel is private, and the database lets a browser listen to it and share a seat, nothing more.
- While a phone listens in a zone, no other phone can report for that zone. A phone that scanned its code at the front desk takes the zone from one that did not, so show those codes only to phones you set up. In a zone without a phone, anyone with the room code can place one.
- Seats come from the browsers themselves, so a person with the code could still add false ones. Receivers validate every payload.
- A seat shares its zone, the timer that runs there, and how many seats you say are left. It carries no name, and it goes when you leave or close the page.
- A question to Ask Tala goes from the server to Groq with the seat, the zone names, their rules and their loudness. Nothing else goes with it, and Tala does not store it. Anyone with the room code can ask, and so can visitors of the sample room, so they all share your Groq limits. One network can ask 20 questions in ten minutes. To count them, the database keeps a hash of the network address, and removes it at the first question or new room after those ten minutes.
- The study week, the daily goal, the list of visited rooms, and the microphone setting stay in the browser.

## Free tier use

Each phone sends a reading to the server every 2 seconds, and the server passes it on to every open page. Six phones and one room screen produce about 86,000 Realtime messages an hour. In December 2026 the free plan included 2 million messages a month, which is about 23 hours for a room that size, and 100 messages a second, which is six phones and about 26 other open pages. The same six phones make about 11,000 requests an hour to the server. Vercel's free plan included 1 million a month, so the Realtime limit comes first. Seats add a message to every open page when someone sits down, leaves, starts a timer, or says how many seats are left. Check the [current limits](https://supabase.com/docs/guides/realtime/limits) before running a room all day.

Groq counts its limits per model, and Ask Tala tries a second model when the first runs out. In December 2026 its limits page listed 100 requests a day and 10 a minute for each of the two. Check the [current limits](https://console.groq.com/docs/rate-limits).

Free Supabase projects also pause after a week without use, and rooms stop working until you restore the project in the Supabase dashboard.

To trim history older than the 28 days the chart uses:

```sql
delete from public.room_readings where created_at < now() - interval '28 days';
```

## Checks

```sh
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```
