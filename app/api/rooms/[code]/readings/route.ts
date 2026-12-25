import { isRoomCode, parseZoneAverage } from "@/lib/readings";
import { readJson } from "@/lib/request";
import { fail, holdZone, offline, refuse } from "@/lib/rooms";
import { admin } from "@/lib/supabaseAdmin";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!admin) return offline();
  const { code } = await params;
  const body = await readJson(request);
  const average = parseZoneAverage(body);
  if (!isRoomCode(code) || !average) return fail(400, "That reading is not valid.");

  const hold = await holdZone(code, average.zoneId, body);
  if (hold !== "held" && hold !== "early") return refuse(hold);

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
