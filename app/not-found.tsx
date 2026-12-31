import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Radio, Tv, ShoppingBag, CalendarDays, Info } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";

const QUICK_CHANNELS = [
  { label: "Live", href: "/live", code: "05", Icon: Radio },
  { label: "Shop", href: "/shop", code: "06", Icon: ShoppingBag },
  { label: "Events", href: "/events", code: "03", Icon: CalendarDays },
  { label: "About", href: "/about", code: "07", Icon: Info },
];

export default function NotFound() {
  return (
    <section className="notfound-shell" aria-labelledby="notfound-title">
      <div className="notfound-card glass-strong">
        <div className="notfound-top">
          <BrandLogo className="brand-logo-notfound" />
          <span className="eyebrow">HTTP 404 · Off Frequency</span>
        </div>

        <div className="notfound-code-wrap" aria-hidden="true">
          <span className="notfound-code">404</span>
          <div className="notfound-scan" />
        </div>

        <div className="notfound-copy">
          <h1 id="notfound-title">Signal Not Found</h1>
          <p>
            That page or frequency doesn&apos;t exist on G5POT LIVE. It may have been moved, taken offline, or mistyped.
          </p>
        </div>

        <div className="notfound-actions">
          <Link href="/" className="btn btn-primary">
            <ArrowLeft size={15} />
            Back to Home
          </Link>
          <Link href="/episodes" className="btn btn-glass">
            <Tv size={15} />
            Browse Episodes
          </Link>
        </div>

        <div className="notfound-channels" role="navigation" aria-label="Quick channels">
          <p className="eyebrow notfound-channels-label">Tune Back In</p>
          <div className="notfound-channels-grid">
            {QUICK_CHANNELS.map(({ label, href, code, Icon }) => (
              <Link key={href} href={href} className="notfound-channel-link">
                <span className="notfound-channel-left">
                  <span className="mono notfound-channel-code">{code}</span>
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                </span>
                <ArrowUpRight size={14} aria-hidden="true" className="notfound-channel-arrow" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
