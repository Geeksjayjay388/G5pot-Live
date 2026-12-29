"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CHANNELS } from "./DesktopNav";

const TABS = [
  { label: "Home", href: "/" },
  { label: "Tapes", href: "/episodes" },
  { label: "Live", href: "/live", live: true },
  { label: "Shop", href: "/shop" },
];

function haptic() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(10);
}

export default function MobileTabBar() {
  const path = usePathname();
  const router = useRouter();
  const [more, setMore] = useState(false);

  // Swipe left/right to zap between channels.
  useEffect(() => {
    let startX = 0;
    const onStart = (e: TouchEvent) => { startX = e.touches[0].clientX; };
    const onEnd = (e: TouchEvent) => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) < 80) return;
      const idx = CHANNELS.findIndex((c) => c.href === path);
      if (idx < 0) return;
      const next = CHANNELS[idx + (dx < 0 ? 1 : -1)];
      if (next) { haptic(); router.push(next.href); }
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, [path, router]);

  return (
    <>
      {more && (
        <div className="more-sheet" role="dialog" aria-label="More channels">
          {CHANNELS.filter((c) => !TABS.some((t) => t.href === c.href)).map((c) => (
            <Link key={c.href} href={c.href} onClick={() => { haptic(); setMore(false); }}>
              <small>CH {c.n}</small> {c.label}
            </Link>
          ))}
          <Link href="/admin" onClick={() => setMore(false)}><small>CH 08</small> Admin</Link>
          <button onClick={() => setMore(false)}>Close</button>
        </div>
      )}
      <nav className="mobile-tabbar" aria-label="Mobile channels">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} onClick={haptic} className={path === t.href ? "active" : ""}>
            {t.live && <i className="live-dot" />}{t.label}
          </Link>
        ))}
        <button onClick={() => { haptic(); setMore(!more); }} aria-expanded={more}>More</button>
      </nav>
    </>
  );
}
