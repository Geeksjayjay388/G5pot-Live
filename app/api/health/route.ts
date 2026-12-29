import { NextResponse } from "next/server";
import { checkSupabaseHealth } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/** Status only — booleans, never keys or URLs. */
export async function GET() {
  const supabase = await checkSupabaseHealth();
  return NextResponse.json({
    ok: true,
    supabase: {
      configured: supabase.configured,
      serverConfigured: supabase.serverConfigured,
      reachable: supabase.reachable,
    },
  });
}
