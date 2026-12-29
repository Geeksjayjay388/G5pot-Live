"use server";

import { headers } from "next/headers";
import { adminEmails, createAuthClient, isAllowlistedAdmin } from "@/lib/admin-auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { isEmail } from "@/lib/validation";

/**
 * Sends a Supabase Auth magic link. When ADMIN_EMAILS is set, links are
 * only actually sent to allowlisted emails — the response is identical
 * either way so the form can't be used to probe who the admins are.
 */
export async function requestMagicLink(
  email: string,
): Promise<{ ok: boolean; error?: string }> {
  const clean = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!isEmail(clean)) return { ok: false, error: "Enter a valid email address." };
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Admin auth is not configured yet (see setup below)." };
  }
  // Allowlist configured and this email isn't on it: pretend success.
  if (adminEmails().length > 0 && !isAllowlistedAdmin(clean)) {
    return { ok: true };
  }
  const auth = createAuthClient();
  if (!auth) return { ok: false, error: "Admin auth is not configured yet." };

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ??
    `https://${headers().get("host") ?? "localhost:3000"}`;
  const { error } = await auth.auth.signInWithOtp({
    email: clean,
    options: {
      emailRedirectTo: `${origin.replace(/\/$/, "")}/auth/callback?next=/admin`,
      shouldCreateUser: true,
    },
  });
  if (error) {
    return { ok: false, error: "Could not send the sign-in link. Try again shortly." };
  }
  return { ok: true };
}
