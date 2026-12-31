import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

/** Browser client (anon key + RLS). Returns null until env is configured. */
export function getSupabaseBrowser(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  browserClient ??= createClient(url, anon);
  return browserClient;
}

/** Server client. Service role bypasses RLS — server routes only, never import in client components. */
export function getSupabaseServer(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/**
 * Server client for public write-only forms (RSVPs, bookings, chat).
 * Uses service role when configured, otherwise falls back to anon key (governed by write-only RLS policies).
 */
export function getSupabaseServerPublic(): SupabaseClient | null {
  const service = getSupabaseServer();
  if (service) return service;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  return createClient(url, anon, { auth: { persistSession: false } });
}
