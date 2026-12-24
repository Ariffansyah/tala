import { ownerKey } from "./owner";
import type { Plan } from "./plan";
import { roomTopic, type Reading } from "./readings";
import { supabase } from "./supabaseBrowser";

export type Connection = "connecting" | "live" | "offline";

type LinkEvents = {
  onReading: (payload: unknown) => void;
  onNudge: (payload: unknown) => void;
  onSeats: (presence: unknown) => void;
  onConnection: (connection: Connection) => void;
  onPlan: () => void;
};

export const UNREACHABLE = "The server could not be reached. Check your connection.";

export function openLink(code: string, events: LinkEvents) {
  const client = supabase;
  let live = false;
  let seat: string | null = null;
  const channel = client?.channel(roomTopic(code));
  channel
    ?.on("presence", { event: "sync" }, () => events.onSeats(channel.presenceState()))
    .on("broadcast", { event: "reading" }, ({ payload }) => events.onReading(payload))
    .on("broadcast", { event: "nudge" }, ({ payload }) => events.onNudge(payload))
    .on("broadcast", { event: "plan" }, events.onPlan)
    .subscribe((status) => {
      live = status === "SUBSCRIBED";
      if (live && seat) void channel.track({ zoneId: seat });
      events.onConnection(live ? "live" : "offline");
    });

  return {
    send(reading: Reading) {
      events.onReading(reading);
      if (live) void channel?.send({ type: "broadcast", event: "reading", payload: reading });
    },
    sit(zoneId: string | null) {
      seat = zoneId;
      if (live) void (zoneId ? channel?.track({ zoneId }) : channel?.untrack());
    },
    async nudge(zoneId?: string) {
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
              ? "Sent. Only the phone on that table shows it."
              : "Sent. The room screen shows it without a name."
            : (body.error ?? "The nudge was not sent. Try again."),
          retryAfter: body.retryAfter ?? 0,
        };
      } catch {
        return { message: UNREACHABLE, retryAfter: 0 };
      }
    },
    async planChanged(from: Plan) {
      try {
        const response = await fetch(`/api/rooms/${code}/plan`);
        return response.ok && JSON.stringify(await response.json()) !== JSON.stringify(from);
      } catch {
        return false;
      }
    },
    async savePlan(plan: Plan) {
      try {
        const response = await fetch(`/api/rooms/${code}/plan`, {
          method: "PUT",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${ownerKey(code) ?? ""}`,
          },
          body: JSON.stringify(plan),
        });
        if (!response.ok) {
          const body: { error?: string } = await response.json();
          return body.error ?? "The change was not saved. Try again.";
        }
        events.onPlan();
        return null;
      } catch {
        return UNREACHABLE;
      }
    },
    close() {
      if (channel) void client?.removeChannel(channel);
    },
  };
}
