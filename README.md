# Tala

A live noise map for libraries, coding labs, and shared study rooms. Spare phones sit on the tables and measure how loud it is. Everyone else sees where it is quiet right now. Audio is never recorded, stored, or sent.

Built for Cosmo Hacks 2026, Tech for Student & Community Life.

Nothing on screen is simulated. Every reading comes from a microphone that is listening right now, or from an average that one saved earlier.

| Route | What it is for |
| --- | --- |
| `/` | Create or join a room, or let the page listen to the room you are in. That reading stays in the browser. |
| `/room/[code]` | The live floor plan: best spot, last hour per zone, focus mask, silent nudge, and quiet hours. |
| `/room/[code]/kiosk` | The room screen for a projector or an old tablet. |
| `/room/[code]/walk` | Fill the whole map with one phone. It leads you from zone to zone and measures each for 15 seconds. |
| `/room/[code]/desk` | The front desk, for the room's owner: floor plan, phones, focus rounds, silent hours, and a message to the room. |
| `/room/[code]/signs` | A poster for the entrance and a card for each table, with QR codes, ready to print on A4. |

## What it does

For someone looking for a seat:

- The map names the best spot for quiet work, or a place to talk. When no phone is listening, it uses readings from the last 30 minutes, drawn dashed and marked with their age, then the zone that is usually quietest at this hour.
- Sit here puts a dot on the map. Dots are people who checked in and still have the page open, not a count of free chairs. A seat sends its zone and nothing else.
- Tell me when it's quiet speaks up after a loud zone has been calm for 2 minutes. Share this spot sends a friend a link that opens on that zone.
- A 25 or 50 minute timer ends with a report of how many of those minutes were quiet at your seat.
- Ask them for quiet shows a message on the phone at one table. The silent nudge goes to the whole room. Neither says who asked.
- The start page lists the rooms you have visited, quietest first.

For the phone on a table: it buzzes after 20 seconds of talk where talk is not allowed, warns when its battery is low, and offers to listen again after a reload. Tala can be added to the home screen.

For the owner, at the front desk:

- See which zones have a phone listening, and get a QR code that opens the room on one zone.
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

The start page can listen without any setup. Rooms need Supabase:

1. Create a free Supabase project.
2. Run `supabase/schema.sql` in the SQL editor.
3. In Realtime settings, keep public channel access allowed.
4. Fill in `.env.local` and restart. Newer projects have no `anon` or `service_role` key. Put the publishable key in `NEXT_PUBLIC_SUPABASE_ANON_KEY` and the secret key in `SUPABASE_SERVICE_ROLE_KEY`.

Keep the secret key out of chats and commits. It can read and change everything in the project.

## Put it online

Browsers only open a microphone on `https` or `localhost`, so a phone cannot listen on an address like `http://192.168.1.20:3000`. There are two ways to get an https address:

- Import the project in Vercel, add the same three variables, and deploy. Redeploy after changing them.
- For one afternoon, run `pnpm build && pnpm start` and point a tunnel at it, for example `cloudflared tunnel --url http://localhost:3000`. The address is new each time.

Open Tala on that address and the QR codes for phones appear.

## Set up a room

1. Create a room on the start page. That browser becomes the owner.
2. Open the front desk, choose Edit plan, and match the plan to the real room. See below. Copy the owner link to run the room from another device.
3. At the front desk, show the code of a zone and scan it with the phone you want to leave there. Choose Listen from here and allow the microphone. Plug the phone in and leave the page open. Repeat for each zone.
4. When the room is quiet, press The room is quiet now on each phone. Microphones differ, so this sets the quiet moment to 40 dB on every table. The phone remembers it.
5. Open the room screen on the projector, and print the signs.

With a single phone, choose Walk the room instead of steps 3 and 4.

## Match the plan to your room

Edit plan has two views.

- **Zones**: up to 12 areas that people would recognise, each with a name, a house rule, and furniture that fills it by itself.
- **Room and furniture**: the size of the room, from 10 by 8 to 36 by 24 meters, and up to 60 pieces. Doors and windows snap to the nearest wall. Closed areas are not part of the room: put one in a corner for an L shape, or use it for a storeroom. Furniture can be moved, resized, turned, and copied. Clear the automatic furniture to place every piece yourself.

Walls are straight, and pieces turn in quarter turns. Print the signs again after changing the plan.

## How it decides

- `lib/engine.ts` reads an `AnalyserNode` (FFT 2048) every 50 ms. `lib/loudness.ts` turns that into the A-weighted level a sound meter shows, and the level between 300 Hz and 3 kHz, where voices are.
- `lib/classifier.ts` looks at the last 15 seconds and takes the level that was reached for at least 3 of them. A clap, a cough, or a chair scrape is over too soon to count. A conversation gets there with its pauses. Steady sound such as ventilation is taken out of the voice level, so a room with a fan can still read Quiet.
- `lib/readings.ts` compares each zone with its house rule. Talk in a group zone never warms the room screen. Talk in a quiet zone does after 20 seconds. `lib/rules.ts` swaps the house rules during silent hours and focus rounds, and puts them back afterwards.
- `lib/history.ts` turns the saved minutes into quiet hours, the usual quietest zone, the timer's report, and the front desk's advice. An hour counts once it has 10 measured minutes, and advice needs 2 hours of readings from that zone.
- The limits were checked on seven recorded conversations and 56 recorded room noises, from the AMI corpus, Wikimedia Commons, and ESC-50.
- Decibels stay approximate, because browsers do not expose calibrated levels.

## Who can do what

- Anyone with the room code can view the room, take a seat, place a phone, walk the room, and send a nudge.
- Only the owner link can change the floor plan, focus rounds, silent hours, and the message. The server stores a hash of its key.
- Tables are closed to the public key. All reads and writes go through route handlers that validate input.
- History keeps at most one average per zone per minute. A room accepts one nudge every 20 seconds, enforced in Postgres.
- Live readings and seats go between browsers over a public broadcast channel, so a person with the code could send false ones. Receivers validate every payload.
- The timer, the list of visited rooms, and the microphone setting stay in the browser.

## Free tier use

Each phone sends one message every 2 seconds, and every other open client receives it. Six phones and one room screen produce about 75,000 Realtime messages an hour. In December 2026 the free plan included 2 million messages a month, which is about 26 hours for a room that size, and 100 messages a second, which is six phones and about 27 other open pages. Seats add a message to every open page when someone sits down or leaves. Check the [current limits](https://supabase.com/docs/guides/realtime/limits) before running a room all day.

Free projects also pause after a week without use, and rooms stop working until you restore the project in the Supabase dashboard.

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
