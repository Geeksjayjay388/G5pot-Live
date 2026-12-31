import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

export interface AuthenticatedCaller {
  user: User;
  token: string;
  authed: SupabaseClient;
  url: string;
  anon: string;
}

export async function requireAuthenticatedCaller(
  req: NextRequest,
): Promise<{ ok: true; caller: AuthenticatedCaller } | { ok: false; res: NextResponse }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return {
      ok: false,
      res: NextResponse.json({ error: "Authentication service is not configured." }, { status: 500 }),
    };
  }

  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return {
      ok: false,
      res: NextResponse.json({ error: "Please sign in to continue." }, { status: 401 }),
    };
  }

  const authed = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userErr } = await authed.auth.getUser(token);
  if (userErr || !userData?.user) {
    return {
      ok: false,
      res: NextResponse.json({ error: "Session expired. Please sign in again." }, { status: 401 }),
    };
  }

  return {
    ok: true,
    caller: {
      user: userData.user,
      token,
      authed,
      url,
      anon,
    },
  };
}

export async function requireAdminCaller(
  req: NextRequest,
): Promise<{ ok: true; caller: AuthenticatedCaller } | { ok: false; res: NextResponse }> {
  const auth = await requireAuthenticatedCaller(req);
  if (!auth.ok) return auth;

  const { data: profile, error: profErr } = await auth.caller.authed
    .from("profiles")
    .select("role")
    .eq("id", auth.caller.user.id)
    .maybeSingle();

  if (profErr || profile?.role !== "admin") {
    return {
      ok: false,
      res: NextResponse.json({ error: "Admin access required." }, { status: 403 }),
    };
  }

  return auth;
}
