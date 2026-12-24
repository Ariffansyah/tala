import { parsePlan } from "@/lib/plan";
import { isRoomCode } from "@/lib/readings";
import { broadcast, fail, hashKey, offline, requirePlan } from "@/lib/rooms";
import { admin } from "@/lib/supabaseAdmin";

type Context = { params: Promise<{ code: string }> };

export async function GET(_request: Request, { params }: Context) {
  const plan = await requirePlan((await params).code);
  return plan ? Response.json(plan) : fail(503, "The room could not be loaded.");
}

export async function PUT(request: Request, { params }: Context) {
  if (!admin) return offline();
  const { code } = await params;
  const plan = parsePlan(await request.json().catch(() => null));
  if (!isRoomCode(code) || !plan) return fail(400, "That floor plan is not valid.");

  const key = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const { data, error } = await admin
    .from("rooms")
    .update({ plan })
    .eq("code", code)
    .eq("owner_hash", hashKey(key))
    .select("code");
  if (error) {
    console.error("plan update failed", error.message);
    return fail(500, "The change was not saved. Try again.");
  }
  if (data.length === 0) return fail(403, "Only the room's owner can change this room.");

  await broadcast(code, "plan", {});
  return new Response(null, { status: 204 });
}
