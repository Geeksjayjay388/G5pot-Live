import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getSupabaseServer } from "./supabase";

export type AdminAuthResult =
  | { ok: true; supabase: SupabaseClient; user: User }
  | { ok: false; response: NextResponse };

/**
 * Verifies the caller's Supabase Bearer token on the server and checks
 * that their profile row has role === 'admin'.
 */
export async function requireAdmin(req: Request): Promise<AdminAuthResult> {
  const supabase = getSupabaseServer();
  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Server admin key is not configured yet. Add SUPABASE_SERVICE_ROLE_KEY in your environment variables.",
          code: "MISSING_SERVICE_KEY",
        },
        { status: 503 },
      ),
    };
  }

  const header = req.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();

  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  if (userErr || !userData.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid or expired session." }, { status: 401 }),
    };
  }

  const { data: profile, error: profErr } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (profErr || profile?.role !== "admin") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Admin role required." }, { status: 403 }),
    };
  }

  return { ok: true, supabase, user: userData.user };
}
