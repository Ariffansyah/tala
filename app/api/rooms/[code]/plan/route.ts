import { parsePlan } from "@/lib/plan";
import { isRoomCode } from "@/lib/readings";
import { readJson } from "@/lib/request";
import { broadcast, fail, findPlan, hashKey, offline } from "@/lib/rooms";
import { admin } from "@/lib/supabaseAdmin";

type Context = { params: Promise<{ code: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { code } = await params;
  const plan = isRoomCode(code) ? await findPlan(code) : undefined;
  if (plan === undefined) return fail(404, "That room does not exist.");
  return plan ? Response.json(plan) : fail(503, "The room could not be loaded.");
}

export async function PUT(request: Request, { params }: Context) {
  if (!admin) return offline();
  const { code } = await params;
  const body = await readJson(request);
  const plan = parsePlan(body);
  if (!isRoomCode(code) || !plan) return fail(400, "That floor plan is not valid.");

  const key = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  // The whole plan is replaced, so a change made to an old copy would undo what others saved since.
  const from = parsePlan((body as { from?: unknown }).from);
  if (from) {
    const kept = await findPlan(code);
    if (kept === null) return fail(503, "The change was not saved. Try again.");
    if (kept && JSON.stringify(kept) !== JSON.stringify(from))
      return fail(409, "The room was changed somewhere else in the meantime. Look at it, then try again.");
  }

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
