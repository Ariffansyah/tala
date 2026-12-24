import { isRoomCode } from "@/lib/readings";
import { fail, hashKey, offline } from "@/lib/rooms";
import { admin } from "@/lib/supabaseAdmin";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!admin) return offline();
  const { code } = await params;
  if (!isRoomCode(code)) return fail(400, "That room code is not valid.");

  const key = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const { data, error } = await admin
    .from("rooms")
    .select("code")
    .eq("code", code)
    .eq("owner_hash", hashKey(key))
    .maybeSingle();
  if (error) {
    console.error("owner check failed", error.message);
    return fail(500, "The owner link could not be checked. Try again.");
  }
  return data ? new Response(null, { status: 204 }) : fail(403, "That is not this room's owner link.");
}
