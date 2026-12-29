import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseServer, isSupabaseConfigured } from "./supabase";

/**
 * Admin auth — email magic link only (Supabase Auth).
 * There is no public directory path into admin: /admin is guarded
 * server-side, and only allowlisted emails (ADMIN_EMAILS, server-only)
 * or profiles.role = 'admin' get in. Never trust the client.
 */

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowlistedAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  return adminEmails().includes(email.toLowerCase());
}

/** Supabase client bound to the request cookies (session-aware). */
export function createAuthClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const cookieStore = cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component — middleware refreshes sessions.
        }
      },
    },
  });
}

export interface AdminUser {
  id: string;
  email: string;
  via: "allowlist" | "role";
}

/**
 * Returns the signed-in admin, or null. Verifies the session with
 * Supabase Auth (getUser hits the Auth server — not just cookie decode),
 * then checks ADMIN_EMAILS allowlist OR profiles.role = 'admin'.
 */
export async function getAdminUser(): Promise<AdminUser | null> {
  if (!isSupabaseConfigured()) return null;
  const auth = createAuthClient();
  if (!auth) return null;
  const {
    data: { user },
  } = await auth.auth.getUser();
  if (!user?.email) return null;
  if (isAllowlistedAdmin(user.email)) {
    return { id: user.id, email: user.email, via: "allowlist" };
  }
  // Role check via service role when available, else the user's own
  // session (RLS: profiles self-read).
  const db = getSupabaseServer() ?? auth;
  const { data } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (data?.role === "admin") {
    return { id: user.id, email: user.email, via: "role" };
  }
  return null;
}

/** For server actions / API routes: throws when not an admin. */
export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getAdminUser();
  if (!admin) throw new Error("Unauthorized");
  return admin;
}
