"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import BrandLogo from "./BrandLogo";

const CHANNEL_MAP: Record<string, { n: string; label: string }> = {
  "/": { n: "01", label: "Home" },
  "/episodes": { n: "02", label: "Episodes" },
  "/events": { n: "03", label: "Events" },
  "/exclusive": { n: "04", label: "Exclusive" },
  "/live": { n: "05", label: "Live" },
  "/shop": { n: "06", label: "Shop" },
  "/shop/receipt": { n: "06", label: "Order Receipt" },
  "/about": { n: "07", label: "About" },
  "/admin": { n: "08", label: "Admin" },
  "/account": { n: "··", label: "Account" },
  "/auth/callback": { n: "··", label: "Google Auth" },
};

const LOADER_EVENT = "g5pot:navigate";

export function triggerBroadcastLoader(href: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(LOADER_EVENT, { detail: { href } }));
}

function getChannelInfo(pathname: string) {
  const clean = pathname.split("?")[0].split("#")[0] || "/";
  if (clean.startsWith("/episodes/")) return { n: "02", label: "Now Playing" };
  return CHANNEL_MAP[clean] ?? { n: "··", label: "Broadcast" };
}

const EASE_BROADCAST = [0.22, 1, 0.36, 1] as const;

export default function BroadcastLoader() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [target, setTarget] = useState<{ n: string; label: string }>({
    n: "01",
    label: "Home",
  });
  const startedAtRef = useRef<number>(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearTimers() {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }

  function showForPath(href: string) {
    const clean = href.split("?")[0].split("#")[0] || "/";
    if (clean === pathname) return;

    clearTimers();
    startedAtRef.current = Date.now();
    setTarget(getChannelInfo(clean));
    setVisible(true);

    // Safety cap so the overlay can never get stuck
    safetyTimerRef.current = setTimeout(() => {
      setVisible(false);
    }, 2600);
  }

  // Listen to internal link clicks & imperative swipe navigations
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      try {
        const url = new URL(anchor.href, window.location.href);
        if (url.origin !== window.location.origin) return;
        showForPath(url.pathname);
      } catch {
        // Ignore malformed URLs
      }
    };

    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<{ href?: string }>).detail;
      if (detail?.href) showForPath(detail.href);
    };

    const onPopState = () => {
      showForPath(window.location.pathname);
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener(LOADER_EVENT, onCustom);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(LOADER_EVENT, onCustom);
      window.removeEventListener("popstate", onPopState);
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Dismiss cleanly once the new route has mounted (minimum dwell avoids jarring flash)
  useEffect(() => {
    if (!visible) return;
    const elapsed = Date.now() - startedAtRef.current;
    const minDwell = 540;
    const remaining = Math.max(120, minDwell - elapsed);

    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setVisible(false);
      if (safetyTimerRef.current) {
        clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = null;
      }
    }, remaining);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="broadcast-loader"
          role="status"
          aria-live="polite"
          aria-label={`Loading ${target.label}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.015 }}
          transition={{ duration: 0.28, ease: EASE_BROADCAST }}
        >
          <div className="broadcast-loader-dots" aria-hidden="true" />
          <div className="broadcast-loader-ring" aria-hidden="true" />

          <motion.div
            className="broadcast-loader-core"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.3, ease: EASE_BROADCAST }}
          >
            <p className="broadcast-loader-kicker">
              <span>Channel {target.n}</span>
              <span aria-hidden="true">·</span>
              <span>{target.label}</span>
            </p>

            <div className="broadcast-loader-logo" aria-hidden="true">
              <BrandLogo className="brand-logo-loader" alt="" />
            </div>

            <div className="broadcast-loader-eq" aria-hidden="true">
              {Array.from({ length: 11 }).map((_, i) => {
                const isCenter = i === 5 || i === 4 || i === 6;
                return (
                  <span
                    key={i}
                    className={isCenter ? "eq-red" : undefined}
                    style={{ animationDelay: `${Math.abs(i - 5) * 85}ms` }}
                  />
                );
              })}
            </div>

            <div className="broadcast-loader-track" aria-hidden="true">
              <motion.span
                className="broadcast-loader-bar"
                initial={{ x: "-100%" }}
                animate={{ x: "220%" }}
                transition={{
                  duration: 0.95,
                  repeat: Infinity,
                  ease: [0.4, 0, 0.2, 1],
                }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
