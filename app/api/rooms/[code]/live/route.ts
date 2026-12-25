import { isRoomCode, parseReading } from "@/lib/readings";
import { readJson } from "@/lib/request";
import { broadcast, fail, holdZone, offline, refuse } from "@/lib/rooms";
import { admin } from "@/lib/supabaseAdmin";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!admin) return offline();
  const { code } = await params;
  const body = await readJson(request);
  const reading = parseReading(body);
  if (!isRoomCode(code) || !reading) return fail(400, "That reading is not valid.");

  const hold = await holdZone(code, reading.zoneId, body);
  if (hold === "early") return new Response(null, { status: 204 });
  if (hold !== "held") return refuse(hold);
  if (!(await broadcast(code, "reading", { ...reading, timestamp: Date.now() })))
    return fail(502, "The reading did not reach the room.");
  return new Response(null, { status: 204 });
}
