import { findZone, parsePlan } from "@/lib/plan";
import { isRoomCode, parseZoneAverage } from "@/lib/readings";
import { fail, offline } from "@/lib/rooms";
import { admin } from "@/lib/supabaseAdmin";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!admin) return offline();
  const { code } = await params;
  const average = parseZoneAverage(await request.json().catch(() => null));
  if (!isRoomCode(code) || !average) return fail(400, "That reading is not valid.");

  const room = await admin.from("rooms").select("plan").eq("code", code).maybeSingle();
  if (room.error) {
    console.error("room lookup failed", room.error.message);
    return fail(500, "The reading could not be saved.");
  }
  if (!room.data) return fail(404, "That room does not exist.");
  const plan = parsePlan(room.data.plan);
  if (!plan || !findZone(plan, average.zoneId)) return fail(400, "That zone is not in this room.");

  const { error } = await admin.from("room_readings").insert({
    room_code: code,
    zone_id: average.zoneId,
    avg_db: average.avgDb,
    speech_energy: average.speechEnergy,
  });
  if (error?.code === "23505") return fail(429, "This zone already has a reading for this minute.");
  if (error) {
    console.error("reading insert failed", error.message);
    return fail(500, "The reading could not be saved.");
  }
  return new Response(null, { status: 204 });
}
