import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Config comes from env vars only (.env.local locally, hosting env in prod).
// The publishable key is browser-visible by design; RLS protects the data.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let browserClient: SupabaseClient | null = null;

/** Browser client (publishable key + RLS). */
export function getSupabaseBrowser(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null;
  browserClient ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return browserClient;
}

/** Server client. Service role bypasses RLS — server routes only, never import in client components. */
export function getSupabaseServer(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false } });
}

/** True when URL + publishable key are set (values never exposed). */
export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

/** True when the server-only service-role key is also set. */
export function isSupabaseServerConfigured(): boolean {
  return Boolean(SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Public-read client for server components (publishable key, RLS applies,
 * no session persistence). Safe for episodes/events/products/chat reads.
 */
export function getSupabasePublic(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Reachability probe for /api/health. Returns no secrets, never throws. */
export async function checkSupabaseHealth(): Promise<{
  configured: boolean; serverConfigured: boolean; reachable: boolean;
}> {
  const configured = isSupabaseConfigured();
  const serverConfigured = isSupabaseServerConfigured();
  if (!configured || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    return { configured, serverConfigured, reachable: false };
  }
  try {
    const res = await fetch(`${SUPABASE_URL.replace(/\/$/, "")}/auth/v1/health`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    return { configured, serverConfigured, reachable: res.ok };
  } catch {
    return { configured, serverConfigured, reachable: false };
  }
}
