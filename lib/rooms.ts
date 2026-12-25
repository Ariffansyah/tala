import "server-only";
import { createHash } from "node:crypto";
import { notFound } from "next/navigation";
import { parsePlan, type Plan } from "./plan";
import { isRoomCode, roomTopic } from "./readings";
import { callerOf, limiter } from "./request";
import { admin } from "./supabaseAdmin";

export const fail = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  Response.json({ error, ...extra }, { status });

export const offline = () =>
  fail(503, "This server has no room database yet, so rooms cannot be created on it.");

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export async function broadcast(code: string, event: string, payload: Record<string, unknown>) {
  if (!admin) return false;
  const channel = admin.channel(roomTopic(code), { config: { private: true } });
  try {
    await channel.httpSend(event, payload);
    return true;
  } catch (error) {
    console.error(`${event} broadcast failed`, error);
    return false;
  } finally {
    void admin.removeChannel(channel);
  }
}

type Hold = "held" | "early" | "taken" | "missing" | null;

/** Whether this phone may report for the zone. "early" means it did so less than a second ago. */
export async function holdZone(code: string, zoneId: string, body: unknown): Promise<Hold> {
  const { phone, pass } = body as { phone?: unknown; pass?: unknown };
  if (!admin || typeof phone !== "string") return null;
  const { data, error } = await admin.rpc("hold_zone", {
    p_room_code: code,
    p_zone_id: zoneId,
    p_phone_hash: hashKey(phone),
    p_pass: typeof pass === "string" ? pass : null,
  });
  if (error) console.error("zone check failed", error.message);
  return error ? null : (data as Hold);
}

export function refuse(hold: Hold) {
  if (hold === "taken")
    return fail(409, "Another phone is listening here, so this one is not on the map.");
  if (hold === "missing") return fail(404, "That zone is not in this room.");
  return fail(500, "The reading could not be saved.");
}

/** Every copy of the server shares this count. Without the database, each copy keeps its own. */
export function sharedLimiter(name: string, limit: number) {
  const overHere = limiter(limit);
  return async (request: Request) => {
    if (overHere(request)) return true;
    if (!admin) return false;
    // The secret key keeps the hash from being turned back into an address by trying them all.
    const caller = hashKey([name, callerOf(request), process.env.SUPABASE_SERVICE_ROLE_KEY].join());
    const { data, error } = await admin.rpc("count_request", { p_caller: caller });
    if (error) console.error("request count failed", error.message);
    return !error && data > limit;
  };
}

/** Null when the database cannot say, and undefined when there is no such room. */
export async function findPlan(code: string): Promise<Plan | null | undefined> {
  if (!admin) return null;
  const { data, error } = await admin.from("rooms").select("plan").eq("code", code).maybeSingle();
  if (error) {
    console.error("room lookup failed", error.message);
    return null;
  }
  return data ? parsePlan(data.plan) : undefined;
}

export async function requirePlan(code: string): Promise<Plan | null> {
  const plan = isRoomCode(code) ? await findPlan(code) : undefined;
  if (plan === undefined) notFound();
  return plan;
}
