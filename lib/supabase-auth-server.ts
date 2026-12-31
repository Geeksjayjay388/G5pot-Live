import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { isEmailInAdminStore, readAdminEmailsStore } from "@/lib/admin-emails-store";

export interface AuthenticatedCaller {
  user: User;
  token: string;
  authed: SupabaseClient;
  url: string;
  anon: string;
}

export function createServiceRoleClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function isVerifiedUserEmail(user: User): boolean {
  const email = (user.email ?? "").trim();
  if (!email) return false;
  const provider =
    typeof user.app_metadata?.provider === "string" ? user.app_metadata.provider : "";
  const providers = Array.isArray(user.app_metadata?.providers)
    ? user.app_metadata.providers
    : [];
  return Boolean(
    user.email_confirmed_at ||
      user.confirmed_at ||
      provider === "google" ||
      providers.includes("google"),
  );
}

export async function isUserAdmin(caller: AuthenticatedCaller): Promise<boolean> {
  const email = (caller.user.email ?? "").trim().toLowerCase();

  try {
    const { data: profile, error } = await caller.authed
      .from("profiles")
      .select("role")
      .eq("id", caller.user.id)
      .maybeSingle();

    if (!error && profile?.role === "admin") {
      return true;
    }
  } catch {
    // ignore and check email allowlists
  }

  if (!email || !isVerifiedUserEmail(caller.user)) {
    return false;
  }

  try {
    const { data: adminRow, error } = await caller.authed
      .from("admin_emails")
      .select("email")
      .eq("email", email)
      .maybeSingle();
    if (!error && adminRow?.email) {
      return true;
    }
  } catch {
    // table may not be migrated yet
  }

  const store = await readAdminEmailsStore();
  return isEmailInAdminStore(store, email);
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

  const admin = await isUserAdmin(auth.caller);
  if (!admin) {
    return {
      ok: false,
      res: NextResponse.json({ error: "Admin access required." }, { status: 403 }),
    };
  }

  return auth;
}
