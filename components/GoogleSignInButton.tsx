"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase";

interface GoogleSignInButtonProps {
  nextPath?: string;
  label?: string;
  onError?: (msg: string) => void;
  className?: string;
}

function sanitizeNextPath(raw?: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/account";
  return raw;
}

function GoogleIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.15 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.02c-.25-.73-.39-1.52-.39-2.32s.14-1.59.39-2.32V6.24H1.03C.37 7.55 0 9.03 0 11.7c0 2.67.37 4.15 1.03 5.46l4-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.12 15.3 0 12 0 7.21 0 3.04 2.85 1.03 7.24l4 3.14c.98-2.94 3.73-5.13 6.97-5.13Z"
      />
    </svg>
  );
}

export default function GoogleSignInButton({
  nextPath = "/account",
  label = "Continue with Google",
  onError,
  className = "",
}: GoogleSignInButtonProps) {
  const [loading, setLoading] = useState(false);
  const [inIframe, setInIframe] = useState(false);
  const [popupAuthUrl, setPopupAuthUrl] = useState<string | null>(null);

  useEffect(() => {
    try {
      setInIframe(window.self !== window.top);
    } catch {
      setInIframe(true);
    }
  }, []);

  async function handleGoogleLogin() {
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      onError?.("Authentication is not configured yet.");
      return;
    }

    setLoading(true);
    setPopupAuthUrl(null);
    try {
      const safeNext = sanitizeNextPath(nextPath);
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

      if (inIframe) {
        // Google blocks accounts.google.com inside embedded iframes with HTTP 403.
        // Generate the OAuth URL without navigating the iframe and offer a full-tab link.
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo,
            skipBrowserRedirect: true,
            queryParams: {
              prompt: "select_account",
            },
          },
        });

        if (error) {
          onError?.(
            error.message.includes("provider")
              ? "Google Sign-In is not enabled in Supabase yet (enable Google under Authentication -> Providers) or use Email sign-in below."
              : error.message,
          );
          setLoading(false);
          return;
        }

        if (data?.url) {
          try {
            if (window.top) {
              window.top.location.href = data.url;
              return;
            }
          } catch {
            // Cross-origin iframe blocked top-level navigation; show direct full-tab link below.
          }
          setPopupAuthUrl(data.url);
        }
        setLoading(false);
        return;
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        onError?.(
          error.message.includes("provider")
            ? "Google Sign-In is not enabled in Supabase yet (enable Google under Authentication -> Providers) or use Email sign-in below."
            : error.message,
        );
        setLoading(false);
      }
    } catch {
      onError?.("Could not start Google Sign-In. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="google-auth-wrap">
      <button
        type="button"
        className={`btn btn-google ${className}`.trim()}
        onClick={handleGoogleLogin}
        disabled={loading}
      >
        {loading ? <Loader2 size={16} className="spin-icon" /> : <GoogleIcon />}
        <span>{loading ? "Connecting to Google..." : label}</span>
      </button>

      {inIframe && popupAuthUrl && (
        <div className="iframe-oauth-hint">
          <p>
            Google blocks sign-in inside embedded preview frames (error 403). Open sign-in in a normal browser tab to continue:
          </p>
          <a
            href={popupAuthUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-sm"
            style={{ width: "100%" }}
          >
            <ExternalLink size={14} /> Open Google Sign-In in New Tab
          </a>
        </div>
      )}
    </div>
  );
}
