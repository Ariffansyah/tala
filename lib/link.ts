import { ownerKey } from "./owner";
import type { Presence } from "./people";
import { phoneProof } from "./phone";
import {
  EMIT_MS,
  NUDGE_COOLDOWN_S,
  roomTopic,
  SAMPLE_CODE,
  STALE_MS,
  type Reading,
} from "./readings";
import { parsePlan, type Plan } from "./plan";
import { samplePeople, sampleReadings } from "./sampleRoom";
import { supabase } from "./supabaseBrowser";

export type Connection = "connecting" | "live" | "offline";

type LinkEvents = {
  onReading: (payload: unknown) => void;
  onNudge: (payload: unknown) => void;
  onPeople: (presence: unknown) => void;
  onConnection: (connection: Connection) => void;
  onPlan: () => void;
};

export const UNREACHABLE = "The server could not be reached. Check your connection.";

const SENT = "Sent. The room screen shows it without a name.";
const ASKED = "Sent. Only the phone on that table shows it.";
const REJOIN_MS = 5000;

type NudgeResult = { message: string; retryAfter: number };

export type RoomLink = {
  /** Says why the room does not take readings from this phone, if it does not. */
  send: (reading: Reading) => Promise<string | null>;
  sit: (presence: Presence | null) => void;
  nudge: (zoneId?: string) => Promise<NudgeResult>;
  readPlan: () => Promise<Plan | null>;
  /** `from` is the plan the change was made to. The server refuses when the room has another one now. */
  savePlan: (plan: Plan, from: Plan) => Promise<string | null>;
  close: () => void;
};

/** `self` names this page among the people in the room, and is new on every visit. */
export function openLink(code: string, self: string, events: LinkEvents): RoomLink {
  return code === SAMPLE_CODE ? openSample(self, events) : openRoom(code, self, events);
}

function openSample(self: string, events: LinkEvents): RoomLink {
  const askedAt = new Map<string, number>();
  const measuredHere = new Map<string, number>();
  let seat: Presence | null = null;
  const tick = () => {
    const now = Date.now();
    for (const reading of sampleReadings(now, askedAt))
      if (now - (measuredHere.get(reading.zoneId) ?? 0) > EMIT_MS * 2) events.onReading(reading);
  };
  const showPeople = () =>
    events.onPeople({ ...samplePeople(Date.now()), ...(seat && { [self]: [seat] }) });
  const opening = setTimeout(() => {
    events.onConnection("live");
    showPeople();
    tick();
  });
  const timers = [setInterval(tick, EMIT_MS), setInterval(showPeople, 60_000)];
  return {
    send(reading) {
      measuredHere.set(reading.zoneId, Date.now());
      events.onReading(reading);
      return Promise.resolve(null);
    },
    sit(presence) {
      seat = presence;
      showPeople();
    },
    nudge(zoneId) {
      const now = Date.now();
      const zones = zoneId ? [zoneId] : sampleReadings(now, askedAt).map((one) => one.zoneId);
      for (const id of zones) askedAt.set(id, now);
      events.onNudge({ zoneId });
      return Promise.resolve({ message: zoneId ? ASKED : SENT, retryAfter: NUDGE_COOLDOWN_S });
    },
    readPlan: () => Promise.resolve(null),
    savePlan: () => Promise.resolve("The sample room cannot be changed."),
    close() {
      clearTimeout(opening);
      timers.forEach(clearInterval);
    },
  };
}

function openRoom(code: string, self: string, events: LinkEvents): RoomLink {
  const client = supabase;
  let live = false;
  let left = false;
  let seat: Presence | null = null;
  let rejoining: ReturnType<typeof setTimeout> | undefined;
  let sending = false;
  let refused: string | null = null;

  const join = () => {
    // The database lets a browser listen here and share a seat. Only the server can send the rest.
    const joined = client?.channel(roomTopic(code), {
      config: { private: true, presence: { key: self } },
    });
    joined
      ?.on("presence", { event: "sync" }, () => events.onPeople(joined.presenceState()))
      .on("broadcast", { event: "reading" }, ({ payload }) => events.onReading(payload))
      .on("broadcast", { event: "nudge" }, ({ payload }) => events.onNudge(payload))
      .on("broadcast", { event: "plan" }, events.onPlan)
      .subscribe((status) => {
        if (left) return;
        live = status === "SUBSCRIBED";
        if (live && seat) void joined.track(seat);
        events.onConnection(live ? "live" : "offline");
        // Supabase rejoins after an error, but never after the server closed the channel.
        if (status === "CLOSED") {
          rejoining = setTimeout(() => {
            channel = join();
          }, REJOIN_MS);
        }
      });
    return joined;
  };
  let channel = join();

  return {
    async send(reading) {
      if (!refused) events.onReading(reading);
      if (sending) return refused;
      sending = true;
      try {
        const response = await fetch(`/api/rooms/${code}/live`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...reading, ...phoneProof(code) }),
          signal: AbortSignal.timeout(STALE_MS),
        });
        refused = response.status === 409 ? (await response.json()).error : null;
      } catch {
        // The next reading is two seconds away and tries again.
      }
      sending = false;
      return refused;
    },
    sit(presence) {
      const wasSeated = seat !== null;
      seat = presence;
      if (!live) return;
      if (presence) void channel?.track(presence);
      else if (wasSeated) void channel?.untrack();
    },
    async nudge(zoneId) {
      try {
        const response = await fetch(`/api/rooms/${code}/nudge`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ zoneId }),
        });
        const body: { error?: string; retryAfter?: number } = await response.json();
        return {
          message: response.ok
            ? zoneId
              ? ASKED
              : SENT
            : (body.error ?? "The nudge was not sent. Try again."),
          retryAfter: body.retryAfter ?? 0,
        };
      } catch {
        return { message: UNREACHABLE, retryAfter: 0 };
      }
    },
    async readPlan() {
      try {
        const response = await fetch(`/api/rooms/${code}/plan`);
        return response.ok ? parsePlan(await response.json()) : null;
      } catch {
        return null;
      }
    },
    async savePlan(plan, from) {
      try {
        const response = await fetch(`/api/rooms/${code}/plan`, {
          method: "PUT",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${ownerKey(code) ?? ""}`,
          },
          body: JSON.stringify({ ...plan, from }),
        });
        if (response.ok) return null;
        if (response.status === 409) events.onPlan();
        const body: { error?: string } = await response.json();
        return body.error ?? "The change was not saved. Try again.";
      } catch {
        return UNREACHABLE;
      }
    },
    close() {
      left = true;
      clearTimeout(rejoining);
      if (channel) void client?.removeChannel(channel);
    },
  };
}
