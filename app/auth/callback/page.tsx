"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, AlertCircle } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase";

function safeNextTarget(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/account";
  return raw;
}

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setError("Authentication service is not configured.");
      return;
    }

    let cancelled = false;
    async function completeAuth() {
      if (!supabase) return;
      const params = new URLSearchParams(window.location.search);
      const errDesc = params.get("error_description") || params.get("error");
      if (errDesc) {
        if (!cancelled) setError(errDesc);
        return;
      }

      const nextUrl = safeNextTarget(params.get("next"));
      const code = params.get("code");

      try {
        if (code) {
          const { error: exchErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchErr && !cancelled) {
            setError(exchErr.message);
            return;
          }
        }

        // Wait briefly for session hydration (handles both PKCE & implicit hash flows)
        for (let attempt = 0; attempt < 8; attempt++) {
          const { data } = await supabase.auth.getSession();
          if (data.session) {
            if (!cancelled) router.replace(nextUrl);
            return;
          }
          await new Promise((r) => setTimeout(r, 200));
        }

        if (!cancelled) router.replace(nextUrl);
      } catch {
        if (!cancelled) setError("Could not complete Google sign-in. Please try again.");
      }
    }

    void completeAuth();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="auth-shell">
      <div className="auth-card glass-strong" style={{ textAlign: "center" }}>
        {error ? (
          <>
            <AlertCircle size={28} color="#f3c4c3" style={{ margin: "0 auto" }} />
            <h1 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Sign-In Incomplete</h1>
            <p className="notice notice-error">{error}</p>
            <Link href="/account" className="btn btn-primary">
              Back to Sign In
            </Link>
          </>
        ) : (
          <>
            <Loader2 size={28} className="spin-icon" style={{ margin: "0 auto", color: "var(--white)" }} />
            <p className="eyebrow">G5POT LIVE · Google Auth</p>
            <h1 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Completing Sign-In</h1>
            <p style={{ color: "var(--grey)", fontSize: "0.9rem" }}>
              Securing your session and returning you to the broadcast.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
