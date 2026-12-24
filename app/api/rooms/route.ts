import { randomBytes, randomInt } from "node:crypto";
import { MINUTE_MS } from "@/lib/clock";
import { earlierReadings } from "@/lib/history";
import { DEFAULT_PLAN, MAX_ZONES, parsePlan } from "@/lib/plan";
import { bestSpot, isRoomCode, type RoomSummary } from "@/lib/readings";
import { fail, hashKey, offline } from "@/lib/rooms";
import { admin } from "@/lib/supabaseAdmin";

const LIMIT = 10;
const WINDOW_MS = 10 * 60_000;
const MAX_CALLERS = 5000;
const MAX_CODES = 6;
const NOW_MINUTES = 10;
const callers = new Map<string, { count: number; resetAt: number }>();

function overLimit(caller: string) {
  const now = Date.now();
  if (callers.size > MAX_CALLERS)
    for (const [key, entry] of callers) if (entry.resetAt <= now) callers.delete(key);
  const entry = callers.get(caller);
  if (!entry || entry.resetAt <= now) {
    callers.set(caller, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > LIMIT;
}

type SummaryRow = {
  code: string;
  plan: unknown;
  room_readings: { zone_id: string; avg_db: number; speech_energy: number; created_at: string }[];
};

export async function GET(request: Request) {
  if (!admin) return offline();
  const codes = (new URL(request.url).searchParams.get("codes") ?? "").split(",");
  if (codes.length > MAX_CODES || !codes.every(isRoomCode))
    return fail(400, "Those room codes are not valid.");

  const now = Date.now();
  const { data, error } = await admin
    .from("rooms")
    .select("code, plan, room_readings(zone_id, avg_db, speech_energy, created_at)")
    .in("code", codes)
    .gte("room_readings.created_at", new Date(now - NOW_MINUTES * MINUTE_MS).toISOString())
    .limit((NOW_MINUTES + 1) * MAX_ZONES, { referencedTable: "room_readings" });
  if (error) {
    console.error("room summary failed", error.message);
    return fail(500, "The rooms could not be loaded.");
  }

  const rooms = (data as SummaryRow[]).flatMap((row): RoomSummary[] => {
    const plan = parsePlan(row.plan);
    if (!plan) return [];
    const minutes = row.room_readings.map((reading) => ({
      zoneId: reading.zone_id,
      at: Date.parse(reading.created_at),
      avgDb: reading.avg_db,
      speechEnergy: reading.speech_energy,
    }));
    const measured = earlierReadings(plan, {}, minutes, now);
    const best = bestSpot(plan, measured, "focus");
    const reading = best && measured[best.id];
    return [
      {
        code: row.code,
        zones: plan.zones.length,
        measured: Object.keys(measured).length,
        spot: reading
          ? { name: best.name, dbLevel: Math.round(reading.dbLevel), state: reading.state }
          : null,
      },
    ];
  });
  return Response.json({ rooms });
}

const generatedCode = () => `room-${randomInt(100_000, 1_000_000)}`;

export async function POST(request: Request) {
  if (!admin) return offline();
  const caller =
    request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-real-ip") ?? "local";
  if (overLimit(caller)) return fail(429, "Too many new rooms from this network. Try again later.");

  const body: unknown = await request.json().catch(() => null);
  const requested =
    typeof body === "object" && body !== null && "code" in body ? body.code : undefined;
  const code = requested ?? generatedCode();
  if (!isRoomCode(code)) return fail(400, "That room code is not valid.");

  const ownerKey = randomBytes(24).toString("base64url");
  const { error } = await admin
    .from("rooms")
    .insert({ code, plan: DEFAULT_PLAN, owner_hash: hashKey(ownerKey) });
  if (error?.code === "23505") return fail(409, `${code} already exists. Join it instead.`);
  if (error) {
    console.error("room insert failed", error.message);
    return fail(500, "The room could not be created. Try again.");
  }
  return Response.json({ code, ownerKey }, { status: 201 });
}
