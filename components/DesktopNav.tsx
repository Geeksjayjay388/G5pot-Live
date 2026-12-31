"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Play, Pause } from "lucide-react";
import { usePlayer } from "./PlayerContext";
import BrandLogo from "./BrandLogo";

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
  const { current, isPlaying, togglePlay } = usePlayer();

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
        <Link href="/live" style={{ textDecoration: "none" }}>
          {statusBadge}
        </Link>
      </div>
    </>
  );
}
