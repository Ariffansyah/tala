import { parsePlan } from "@/lib/plan";
import { isRoomCode, NUDGE_COOLDOWN_S, parseNudge } from "@/lib/readings";
import { readJson } from "@/lib/request";
import { broadcast, fail, offline } from "@/lib/rooms";
import { admin } from "@/lib/supabaseAdmin";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!admin) return offline();
  const { code } = await params;
  if (!isRoomCode(code)) return fail(400, "That room code is not valid.");

  const room = await admin.from("rooms").select("plan").eq("code", code).maybeSingle();
  if (room.error) {
    console.error("room lookup failed", room.error.message);
    return fail(500, "The nudge was not sent. Try again.");
  }
  if (!room.data) return fail(404, "That room does not exist.");
  const plan = parsePlan(room.data.plan);
  const nudge = plan && parseNudge(await readJson(request), plan);
  if (!nudge) return fail(400, "That zone is not in this room.");

  const now = Date.now();
  const cutoff = new Date(now - NUDGE_COOLDOWN_S * 1000).toISOString();
  const claim = await admin
    .from("rooms")
    .update({ last_nudge_at: new Date(now).toISOString() })
    .eq("code", code)
    .or(`last_nudge_at.is.null,last_nudge_at.lt.${cutoff}`)
    .select("code");
  if (claim.error) {
    console.error("nudge claim failed", claim.error.message);
    return fail(500, "The nudge was not sent. Try again.");
  }

  if (claim.data.length === 0) {
    const { data, error } = await admin
      .from("rooms")
      .select("last_nudge_at")
      .eq("code", code)
      .maybeSingle();
    if (error || !data) return fail(500, "The nudge was not sent. Try again.");
    const waited = (now - Date.parse(data.last_nudge_at)) / 1000;
    const retryAfter = Math.min(NUDGE_COOLDOWN_S, Math.max(1, Math.ceil(NUDGE_COOLDOWN_S - waited)));
    return fail(429, "Someone just sent a nudge. Give it a moment.", { retryAfter });
  }

  if (!(await broadcast(code, "nudge", { ...nudge, timestamp: now })))
    return fail(502, "The nudge did not reach the room.", { retryAfter: NUDGE_COOLDOWN_S });
  return Response.json({ retryAfter: NUDGE_COOLDOWN_S });
}
