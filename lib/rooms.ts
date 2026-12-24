import "server-only";
import { createHash } from "node:crypto";
import { notFound } from "next/navigation";
import { parsePlan, type Plan } from "./plan";
import { isRoomCode, roomTopic } from "./readings";
import { admin } from "./supabaseAdmin";

export const fail = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  Response.json({ error, ...extra }, { status });

export const offline = () =>
  fail(503, "This server has no room database yet, so rooms cannot be created on it.");

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export async function broadcast(code: string, event: string, payload: Record<string, unknown>) {
  if (!admin) return false;
  const channel = admin.channel(roomTopic(code));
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

export async function requirePlan(code: string): Promise<Plan | null> {
  if (!isRoomCode(code)) notFound();
  if (!admin) return null;
  const { data, error } = await admin.from("rooms").select("plan").eq("code", code).maybeSingle();
  if (error) {
    console.error("room lookup failed", error.message);
    return null;
  }
  if (!data) notFound();
  return parsePlan(data.plan);
}
