import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { ArrowRight, Ticket, Lock, Calendar, MapPin } from "lucide-react";
import { getEpisodes } from "@/lib/youtube";
import { matchProductImage, SCHEDULE } from "@/lib/placeholders";
import type { G5Event, Product } from "@/lib/types";
import BroadcastHero from "@/components/BroadcastHero";
import EpisodeTape from "@/components/EpisodeTape";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/MotionPrimitives";

export const revalidate = 60;

async function getHomeLiveData(): Promise<{ upcomingEvents: G5Event[]; products: Product[] }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { upcomingEvents: [], products: [] };

  try {
    const client = createClient(url, anon, { auth: { persistSession: false } });
    const [evRes, prRes] = await Promise.all([
      client
        .from("events")
        .select("id, title, starts_at, venue, status")
        .eq("status", "upcoming")
        .order("starts_at", { ascending: true, nullsFirst: false })
        .limit(3),
      client
        .from("products")
        .select("id, name, price_kes, sizes, active")
        .eq("active", true)
        .order("created_at", { ascending: false })
        .limit(3),
    ]);

    const upcomingEvents: G5Event[] =
      !evRes.error && Array.isArray(evRes.data)
        ? evRes.data.map((row) => ({
            id: String(row.id),
            title: row.title,
            date: row.starts_at
              ? new Date(row.starts_at).toLocaleString("en-KE", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "Date to be announced",
            venue: row.venue || "Nairobi",
            status: "upcoming",
          }))
        : [];

    const products: Product[] =
      !prRes.error && Array.isArray(prRes.data)
        ? prRes.data.map((row) => ({
            id: String(row.id),
            name: row.name,
            priceKes: Number(row.price_kes) || 0,
            sizes: Array.isArray(row.sizes) && row.sizes.length > 0 ? row.sizes : ["One Size"],
            image: matchProductImage(row.name),
          }))
        : [];

    return { upcomingEvents, products };
  } catch {
    return { upcomingEvents: [], products: [] };
  }
}

export default async function Home() {
  const [episodes, { upcomingEvents, products }] = await Promise.all([
    getEpisodes(6),
    getHomeLiveData(),
  ]);

  return (
    <>
      <BroadcastHero />

      {/* Editorial Ticker Divider */}
      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {Array.from({ length: 8 }).map((_, i) => (
            <span key={i} className="ticker-item">
              <span>G5POT LIVE</span>
              <span aria-hidden="true">·</span>
              <span>Unfiltered Conversations</span>
              <span aria-hidden="true">·</span>
              <span>Real Culture</span>
              <span aria-hidden="true">·</span>
              <span>Listen · Watch · Be Part</span>
            </span>
          ))}
        </div>
      </div>

      {/* Programme Guide */}
      <section className="section">
        <Reveal>
          <div className="section-head">
            <div>
              <p className="eyebrow">Weekly Lineup</p>
              <h2 style={{ marginTop: "0.35rem" }}>Programme Guide</h2>
            </div>
            <Link href="/live" className="section-link">
              Live Console <ArrowRight size={14} />
            </Link>
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="guide-panel glass" role="table" aria-label="Programme guide">
            <div className="guide-header" role="row">
              <span role="columnheader">Day</span>
              <span role="columnheader">Programme</span>
              <span role="columnheader" style={{ textAlign: "right" }}>Format</span>
            </div>
            {SCHEDULE.map((s) => (
              <div key={s.day} role="row" className="guide-row">
                <span role="cell" className="guide-day">
                  {s.day}
                </span>
                <span role="cell" className="guide-show">
                  {s.show}
                </span>
                <span role="cell" className="guide-status">
                  YouTube Live
                </span>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Latest Episodes */}
      <section className="section">
        <Reveal>
          <div className="section-head">
            <div>
              <p className="eyebrow">From @hhthepriest</p>
              <h2 style={{ marginTop: "0.35rem" }}>Latest Broadcasts</h2>
            </div>
            <Link href="/episodes" className="section-link">
              Full Archive <ArrowRight size={14} />
            </Link>
          </div>
        </Reveal>

        <StaggerGroup className="grid-3">
          {episodes.map((ep, i) => (
            <StaggerItem key={ep.id}>
              <EpisodeTape episode={ep} index={i} />
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      {/* Upcoming Events — Split Black & White Studio Pass Tickets */}
      <section className="section">
        <Reveal>
          <div className="section-head">
            <div>
              <p className="eyebrow">Live Gatherings</p>
              <h2 style={{ marginTop: "0.35rem" }}>Upcoming Events</h2>
            </div>
            <Link href="/events" className="section-link">
              All Events <ArrowRight size={14} />
            </Link>
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          {upcomingEvents.length > 0 ? (
            <div style={{ display: "grid", gap: "1.35rem" }}>
              {upcomingEvents.map((ev, i) => (
                <article key={ev.id} className="pass-ticket">
                  <div className="pass-main">
                    <img
                      src="/images/studio-atmosphere.jpg"
                      alt=""
                      className="pass-main-bg"
                      referrerPolicy="no-referrer"
                    />
                    <div className="pass-main-scrim" aria-hidden="true" />

                    <div className="pass-top-bar">
                      <span className="pass-badge">
                        <i className="pass-live-dot" aria-hidden="true" />
                        G5POT LIVE · Studio Pass
                      </span>
                      <span className="pass-serial">
                        NO. G5-{String(i + 1).padStart(3, "0")}
                      </span>
                    </div>

                    <h3 className="pass-title">{ev.title}</h3>

                    <div className="pass-meta-grid">
                      <div className="pass-meta-item">
                        <span className="pass-meta-label">
                          <Calendar size={12} /> Date &amp; Time
                        </span>
                        <span className="pass-meta-value">{ev.date}</span>
                      </div>
                      <div className="pass-meta-item">
                        <span className="pass-meta-label">
                          <MapPin size={12} /> Venue
                        </span>
                        <span className="pass-meta-value">{ev.venue}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pass-stub">
                    <div className="pass-stub-head">
                      <span className="pass-stamp">Admit One</span>
                      <Ticket size={18} color="#0b0b0b" />
                    </div>

                    <div style={{ display: "grid", gap: "0.3rem" }}>
                      <span className="eyebrow">Guest List</span>
                      <h4>RSVP Open</h4>
                    </div>

                    <Link href="/events" className="btn btn-primary btn-sm" style={{ width: "100%" }}>
                      Reserve Seat <ArrowRight size={13} />
                    </Link>

                    <div className="pass-barcode" aria-hidden="true" />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <article className="pass-ticket">
              <div className="pass-main">
                <img
                  src="/images/studio-atmosphere.jpg"
                  alt=""
                  className="pass-main-bg"
                  referrerPolicy="no-referrer"
                />
                <div className="pass-main-scrim" aria-hidden="true" />

                <div className="pass-top-bar">
                  <span className="pass-badge">
                    <i className="pass-live-dot" aria-hidden="true" />
                    G5POT LIVE · Off Stage
                  </span>
                  <span className="pass-serial">INTERMISSION</span>
                </div>

                <h3 className="pass-title">No Current Event — The Mics Are Cooling Off</h3>

                <p className="mono" style={{ fontSize: "0.8rem", color: "#bdbab2", maxWidth: "54ch" }}>
                  Nothing on the live floor right now. Rewatch recent sessions in the archive while the next room gets lined up.
                </p>
              </div>

              <div className="pass-stub">
                <div className="pass-stub-head">
                  <span className="pass-stamp">Standby</span>
                  <Ticket size={18} color="#0b0b0b" />
                </div>

                <div style={{ display: "grid", gap: "0.3rem" }}>
                  <span className="eyebrow">Door Status</span>
                  <h4>No Active RSVP</h4>
                </div>

                <Link href="/episodes" className="btn btn-primary btn-sm" style={{ width: "100%" }}>
                  Watch Broadcasts <ArrowRight size={13} />
                </Link>

                <div className="pass-barcode" aria-hidden="true" />
              </div>
            </article>
          )}
        </Reveal>
      </section>

      {/* Featured Merch — White Editorial Cards */}
      <section className="section">
        <Reveal>
          <div className="section-head">
            <div>
              <p className="eyebrow">G5POT Editions</p>
              <h2 style={{ marginTop: "0.35rem" }}>Merchandise</h2>
            </div>
            <Link href="/shop" className="section-link">
              Visit Shop <ArrowRight size={14} />
            </Link>
          </div>
        </Reveal>

        {products.length === 0 ? (
          <Reveal>
            <div
              className="paper-card"
              style={{
                borderRadius: "var(--r-xl)",
                padding: "clamp(1.8rem, 3.5vw, 2.5rem)",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "1.25rem",
              }}
            >
              <div style={{ display: "grid", gap: "0.35rem" }}>
                <span className="eyebrow">Official Store</span>
                <h3 style={{ fontSize: "clamp(1.5rem, 3vw, 2.1rem)" }}>
                  First Merch Drop Landing Soon
                </h3>
                <p style={{ color: "#4b4942", maxWidth: "52ch", fontSize: "0.92rem" }}>
                  No items listed right now. Real G5POT apparel drops will appear here as soon as they go live in Admin.
                </p>
              </div>
              <Link href="/shop" className="btn btn-primary btn-sm">
                Open Shop <ArrowRight size={13} />
              </Link>
            </div>
          </Reveal>
        ) : (
          <StaggerGroup className="grid-3">
            {products.map((p) => (
              <StaggerItem key={p.id}>
                <article className="product-card paper-card">
                  <div className="product-media">
                    <img
                      src={p.image || matchProductImage(p.name)}
                      alt={p.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="product-img"
                    />
                  </div>
                  <div className="product-body">
                    <div className="product-head-row">
                      <span className="eyebrow">G5POT Apparel</span>
                      <span className="product-price-pill">
                        {p.priceKes > 0 ? `KES ${p.priceKes.toLocaleString()}` : "TBA"}
                      </span>
                    </div>
                    <h3>{p.name}</h3>
                    <div className="product-sizes-meta mono">
                      Sizes: {p.sizes.join(" · ")}
                    </div>
                    <div style={{ marginTop: "auto", paddingTop: "0.5rem" }}>
                      <Link href="/shop" className="btn btn-primary btn-sm" style={{ width: "100%" }}>
                        View &amp; Order <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                </article>
              </StaggerItem>
            ))}
          </StaggerGroup>
        )}
      </section>

      {/* Exclusive Room Teaser */}
      <section className="section">
        <Reveal>
          <div className="locked-card glass">
            <img
              src="/images/studio-atmosphere.jpg"
              alt=""
              className="locked-backdrop"
              referrerPolicy="no-referrer"
            />
            <div className="locked-overlay">
              <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                <Lock size={14} color="#929292" />
                <span className="eyebrow">Members Room</span>
              </div>
              <h2 style={{ fontSize: "clamp(2rem, 4.5vw, 3.2rem)", color: "var(--white)" }}>
                Exclusive Sessions
              </h2>
              <p style={{ maxWidth: "56ch", color: "#bcb9b2" }}>
                Uncut studio conversations, extended cuts, and early access to live event drops. Join the waitlist for the first members release.
              </p>
              <div style={{ paddingTop: "0.4rem" }}>
                <Link href="/exclusive" className="btn btn-glass">
                  Join Waitlist <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
