"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Play, Pause, ShieldCheck, User as UserIcon } from "lucide-react";
import { usePlayer } from "./PlayerContext";
import BrandLogo from "./BrandLogo";
import { getSupabaseBrowser } from "@/lib/supabase";

export const CHANNELS = [
  { n: "01", label: "Home", href: "/" },
  { n: "02", label: "Episodes", href: "/episodes" },
  { n: "03", label: "Events", href: "/events" },
  { n: "04", label: "Exclusive", href: "/exclusive" },
  { n: "05", label: "Live", href: "/live" },
  { n: "06", label: "Shop", href: "/shop" },
  { n: "07", label: "About", href: "/about" },
];

export default function DesktopNav() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [accountLabel, setAccountLabel] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string>("");
  const [isAdmin, setIsAdmin] = useState(false);
  const { current, isPlaying, togglePlay } = usePlayer();
  const supabase = useMemo(() => getSupabaseBrowser(), []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let mounted = true;
    const poll = () => {
      fetch("/api/live")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (mounted && typeof d?.live === "boolean") setIsLive(d.live);
        })
        .catch(() => {});
    };
    poll();
    const id = window.setInterval(poll, 60_000);
    return () => {
      mounted = false;
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const applySession = async (
      sess: { access_token?: string; user?: { email?: string; user_metadata?: Record<string, unknown> } } | null,
    ) => {
      if (!active) return;
      const u = sess?.user ?? null;
      if (!u || !sess?.access_token) {
        setAccountLabel(null);
        setAvatarUrl("");
        setIsAdmin(false);
        return;
      }
      const full =
        (typeof u.user_metadata?.full_name === "string" && u.user_metadata.full_name) ||
        (typeof u.user_metadata?.name === "string" && u.user_metadata.name) ||
        u.email?.split("@")[0] ||
        "Account";
      setAccountLabel(full.split(" ")[0]);
      setAvatarUrl(
        typeof u.user_metadata?.avatar_url === "string"
          ? u.user_metadata.avatar_url
          : typeof u.user_metadata?.picture === "string"
            ? u.user_metadata.picture
            : "",
      );

      try {
        const res = await fetch("/api/account/access", {
          headers: { Authorization: `Bearer ${sess.access_token}` },
          cache: "no-store",
        });
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          setIsAdmin(Boolean(data.isAdmin));
        } else {
          setIsAdmin(false);
        }
      } catch {
        if (active) setIsAdmin(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => void applySession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, sess) => {
      void applySession(sess);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase]);

  const statusBadge = isLive ? (
    <span className="status-inline status-live">
      <i className="status-live-dot" aria-hidden="true" />
      On Air
    </span>
  ) : (
    <span className="status-inline status-standby">
      <i className="status-standby-ring" aria-hidden="true" />
      Standby
    </span>
  );

  return (
    <>
      <div className="desktop-nav-shell">
        <header className={`desktop-nav ${scrolled ? "scrolled" : ""}`}>
          <Link href="/" className="wordmark" aria-label="G5POT LIVE Home">
            <BrandLogo className="brand-logo-nav" />
          </Link>

          <nav aria-label="Channels">
            {CHANNELS.map((c) => {
              const active = path === c.href;
              return (
                <motion.div
                  key={c.href}
                  whileTap={{ scale: 0.94 }}
                  transition={{ type: "spring", stiffness: 450, damping: 28 }}
                  style={{ display: "inline-flex" }}
                >
                  <Link
                    href={c.href}
                    className={`nav-link ${active ? "active" : ""} ${c.href === "/live" ? "nav-link-live" : ""}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-active-liquid"
                        className="nav-active-bg"
                        transition={{
                          type: "spring",
                          stiffness: 290,
                          damping: 22,
                          mass: 0.72,
                        }}
                      />
                    )}
                    <span className="nav-num">{c.n}</span>
                    <span>{c.label}</span>
                  </Link>
                </motion.div>
              );
            })}
          </nav>

          <div className="nav-right">
            <Link
              href="/live"
              className="nav-status-link"
              aria-label={`Broadcast status: ${isLive ? "On Air" : "Standby"}`}
            >
              {statusBadge}
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                className={`nav-account-btn nav-admin-btn ${path === "/admin" ? "active" : ""}`}
                aria-label="Admin Panel"
              >
                <ShieldCheck size={13} />
                <span>Admin Panel</span>
              </Link>
            )}
            <Link
              href="/account"
              className={`nav-account-btn ${path === "/account" ? "active" : ""}`}
              aria-label={accountLabel ? `Account (${accountLabel})` : "Sign In"}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt=""
                  className="nav-account-avatar"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserIcon size={13} />
              )}
              <span>{accountLabel ?? "Sign In"}</span>
            </Link>
            {current && (
              <button
                type="button"
                className="nav-player-btn"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause current episode" : "Resume current episode"}
                title={current.title}
              >
                {isPlaying ? <Pause size={14} /> : <Play size={14} style={{ marginLeft: 1 }} />}
              </button>
            )}
          </div>
        </header>
      </div>

      {/* Minimal mobile top bar */}
      <div className="mobile-top-bar">
        <Link href="/" className="wordmark" aria-label="G5POT LIVE Home">
          <BrandLogo className="brand-logo-mobile" />
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
          <Link href="/live" style={{ textDecoration: "none" }}>
            {statusBadge}
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              className={`nav-account-btn nav-admin-btn ${path === "/admin" ? "active" : ""}`}
              aria-label="Admin Panel"
            >
              <ShieldCheck size={13} />
              <span>Admin</span>
            </Link>
          )}
          <Link href="/account" className="nav-account-btn" aria-label={accountLabel || "Sign In"}>
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="nav-account-avatar" referrerPolicy="no-referrer" />
            ) : (
              <UserIcon size={13} />
            )}
            <span>{accountLabel ?? "Sign In"}</span>
          </Link>
        </div>
      </div>
    </>
  );
}
