import { LOUD_AT, MURMUR_AT } from "@/lib/classifier";
import { MINUTE_MS } from "@/lib/clock";
import { RECENT_MINUTES, type Cell, type History } from "@/lib/history";
import { isTimeZone, MAX_ZONES } from "@/lib/plan";
import { isRoomCode } from "@/lib/readings";
import { fail, offline } from "@/lib/rooms";
import { admin } from "@/lib/supabaseAdmin";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!admin) return offline();
  const { code } = await params;
  const timeZone = new URL(request.url).searchParams.get("tz") ?? "UTC";
  if (!isRoomCode(code) || !isTimeZone(timeZone)) return fail(400, "That request is not valid.");

  const [week, recent] = await Promise.all([
    admin.rpc("room_week", {
      p_room_code: code,
      p_time_zone: timeZone,
      p_talk_at: MURMUR_AT,
      p_loud_at: LOUD_AT,
    }),
    admin
      .from("room_readings")
      .select("zone_id, avg_db, speech_energy, created_at")
      .eq("room_code", code)
      .gte("created_at", new Date(Date.now() - RECENT_MINUTES * MINUTE_MS).toISOString())
      .order("created_at", { ascending: false })
      .limit(RECENT_MINUTES * MAX_ZONES),
  ]);
  const error = week.error ?? recent.error;
  if (error) {
    console.error("history query failed", error.message);
    return fail(500, "The history could not be loaded.");
  }

  const history: History = {
    week: week.data as Cell[],
    recent: (recent.data ?? []).map((row) => ({
      zoneId: row.zone_id,
      at: Date.parse(row.created_at),
      avgDb: row.avg_db,
      speechEnergy: row.speech_energy,
    })),
  };
  return Response.json(history, { headers: { "cache-control": "public, s-maxage=20" } });
}
