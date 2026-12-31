"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Home,
  PlaySquare,
  Radio,
  ShoppingBag,
  Menu,
  X,
  ArrowUpRight,
} from "lucide-react";
import { CHANNELS } from "./DesktopNav";
import { triggerBroadcastLoader } from "./BroadcastLoader";
import { getSupabaseBrowser } from "@/lib/supabase";

const TABS = [
  { label: "Home", href: "/", Icon: Home },
  { label: "Episodes", href: "/episodes", Icon: PlaySquare },
  { label: "Live", href: "/live", Icon: Radio },
  { label: "Shop", href: "/shop", Icon: ShoppingBag },
];

function haptic() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(10);
}

export default function MobileTabBar() {
  const path = usePathname();
  const router = useRouter();
  const [more, setMore] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const supabase = useMemo(() => getSupabaseBrowser(), []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const checkRole = async (token?: string) => {
      if (!active) return;
      if (!token) {
        setIsAdmin(false);
        return;
      }
      try {
        const res = await fetch("/api/account/access", {
          headers: { Authorization: `Bearer ${token}` },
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

    supabase.auth.getSession().then(({ data }) => void checkRole(data.session?.access_token));
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, sess) => {
      void checkRole(sess?.access_token);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase]);

  // Horizontal swipe navigation between channels (ignores inputs and scrollable containers)
  useEffect(() => {
    let startX = 0;
    let startY = 0;
    let ignore = false;

    const onStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.closest("input, textarea, select, [data-no-swipe], .chat-log, .size-row, .hero-stage"))
      ) {
        ignore = true;
        return;
      }
      ignore = false;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };

    const onEnd = (e: TouchEvent) => {
      if (ignore || more) return;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) < 90 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
      const idx = CHANNELS.findIndex((c) => c.href === path);
      if (idx < 0) return;
      const next = CHANNELS[idx + (dx < 0 ? 1 : -1)];
      if (next) {
        haptic();
        triggerBroadcastLoader(next.href);
        router.push(next.href);
      }
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, [path, router, more]);

  return (
    <>
      <AnimatePresence>
        {more && (
          <motion.div
            className="more-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMore(false)}
          >
            <motion.div
              className="more-sheet glass-strong"
              role="dialog"
              aria-label="All channels"
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="more-sheet-head">
                <span className="eyebrow">All Channels</span>
                <button
                  type="button"
                  className="player-icon-btn"
                  onClick={() => setMore(false)}
                  aria-label="Close channel menu"
                >
                  <X size={18} />
                </button>
              </div>

              {CHANNELS.filter((c) => !TABS.some((t) => t.href === c.href)).map((c) => (
                <Link
                  key={c.href}
                  href={c.href}
                  className="more-sheet-link"
                  onClick={() => {
                    haptic();
                    setMore(false);
                  }}
                >
                  <span>
                    <small>{c.n}</small>
                    {c.label}
                  </span>
                  <ArrowUpRight size={16} opacity={0.55} />
                </Link>
              ))}

              <Link
                href="/account"
                className="more-sheet-link"
                onClick={() => {
                  haptic();
                  setMore(false);
                }}
              >
                <span>
                  <small>00</small>
                  Account / Google Sign-In
                </span>
                <ArrowUpRight size={16} opacity={0.55} />
              </Link>

              {isAdmin && (
                <Link
                  href="/admin"
                  className="more-sheet-link"
                  onClick={() => {
                    haptic();
                    setMore(false);
                  }}
                >
                  <span>
                    <small>08</small>
                    Admin Panel
                  </span>
                  <ArrowUpRight size={16} opacity={0.55} />
                </Link>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mobile-tabbar-shell">
        <nav className="mobile-tabbar" aria-label="Mobile channels">
          {TABS.map(({ label, href, Icon }) => {
            const active = path === href && !more;
            return (
              <Link
                key={href}
                href={href}
                onClick={haptic}
                className={`mobile-tab ${active ? "active" : ""}`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-tab-liquid"
                    className="mobile-tab-liquid"
                    transition={{
                      type: "spring",
                      stiffness: 300,
                      damping: 24,
                      mass: 0.75,
                    }}
                  />
                )}
                <Icon size={18} strokeWidth={active ? 2.2 : 1.7} style={{ position: "relative", zIndex: 1 }} />
                <span style={{ position: "relative", zIndex: 1 }}>{label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            className={`mobile-tab ${more ? "active" : ""}`}
            onClick={() => {
              haptic();
              setMore((v) => !v);
            }}
            aria-expanded={more}
          >
            {more && (
              <motion.span
                layoutId="mobile-tab-liquid"
                className="mobile-tab-liquid"
                transition={{
                  type: "spring",
                  stiffness: 300,
                  damping: 24,
                  mass: 0.75,
                }}
              />
            )}
            <span style={{ position: "relative", zIndex: 1, display: "inline-flex" }}>
              {more ? <X size={18} strokeWidth={2} /> : <Menu size={18} strokeWidth={1.7} />}
            </span>
            <span style={{ position: "relative", zIndex: 1 }}>More</span>
          </button>
        </nav>
      </div>
    </>
  );
}
