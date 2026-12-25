import { fail, offline } from "@/lib/rooms";
import { admin } from "@/lib/supabaseAdmin";

// Supabase pauses a free project after a week without traffic, and a prerendered reply would send none.
export const dynamic = "force-dynamic";

export async function GET() {
  if (!admin) return offline();
  const { error } = await admin.from("rooms").select("code").limit(1);
  if (error) {
    console.error("ping failed", error.message);
    return fail(503, "The room database did not answer.");
  }
  return Response.json({ ok: true }, { headers: { "cache-control": "public, s-maxage=60" } });
}
