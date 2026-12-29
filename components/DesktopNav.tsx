"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const CHANNELS = [
  { n: "01", label: "Home", href: "/" },
  { n: "02", label: "Episodes", href: "/episodes" },
  { n: "03", label: "Events", href: "/events" },
  { n: "04", label: "Exclusive", href: "/exclusive" },
  { n: "05", label: "Live", href: "/live" },
  { n: "06", label: "Shop", href: "/shop" },
  { n: "07", label: "About & Bookings", href: "/about" },
];

export default function DesktopNav() {
  const path = usePathname();
  return (
    <header className="desktop-nav">
      <Link href="/" className="wordmark">G5POT<span>LIVE</span></Link>
      <nav aria-label="Channels">
        {CHANNELS.map((c) => (
          <Link key={c.href} href={c.href} className={path === c.href ? "active" : ""}>
            <small>CH {c.n}</small>{c.label}
          </Link>
        ))}
      </nav>
      <span className="on-air"><i />ON AIR</span>
    </header>
  );
}
