import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { ArrowRight, Ticket, Lock, Calendar, MapPin, Image as ImageIcon } from "lucide-react";
import { getEpisodes } from "@/lib/youtube";
import { SCHEDULE } from "@/lib/placeholders";
import { readCatalogMeta } from "@/lib/catalog-meta";
import type { G5Event, GalleryPhoto, Product } from "@/lib/types";
import BroadcastHero from "@/components/BroadcastHero";
import EpisodeTape from "@/components/EpisodeTape";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/MotionPrimitives";

export const revalidate = 0;

async function getHomeLiveData(): Promise<{
  upcomingEvents: G5Event[];
  products: Product[];
  gallery: GalleryPhoto[];
}> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { upcomingEvents: [], products: [], gallery: [] };

  try {
    const client = createClient(url, anon, { auth: { persistSession: false } });
    const [meta, evRes, prRes, galRes] = await Promise.all([
      readCatalogMeta(),
      client
        .from("events")
        .select("id, title, starts_at, venue, status, image_url")
        .eq("status", "upcoming")
        .order("starts_at", { ascending: true, nullsFirst: false })
        .limit(3),
      client
        .from("products")
        .select("id, name, description, price_kes, sizes, active, image_url")
        .eq("active", true)
        .order("created_at", { ascending: false })
        .limit(3),
      client
        .from("gallery_photos")
        .select("id, title, caption, category, image_url, created_at")
        .order("created_at", { ascending: false })
        .limit(6),
    ]);

    let evRows = evRes.data as Record<string, unknown>[] | null;
    let evErr = evRes.error;
    if (evErr?.message?.includes("image_url")) {
      const fb = await client
        .from("events")
        .select("id, title, starts_at, venue, status")
        .eq("status", "upcoming")
        .order("starts_at", { ascending: true, nullsFirst: false })
        .limit(3);
      evRows = fb.data as Record<string, unknown>[] | null;
      evErr = fb.error;
    }

    let prRows = prRes.data as Record<string, unknown>[] | null;
    let prErr = prRes.error;
    if (prErr && (prErr.message.includes("image_url") || prErr.message.includes("description"))) {
      const cols = ["id", "name", "price_kes", "sizes", "active"];
      if (!prErr.message.includes("image_url")) cols.push("image_url");
      if (!prErr.message.includes("description")) cols.push("description");

      const fb1 = await client
        .from("products")
        .select(cols.join(", "))
        .eq("active", true)
        .order("created_at", { ascending: false })
        .limit(3);
      prRows = fb1.data as Record<string, unknown>[] | null;
      prErr = fb1.error;

      if (prErr && (prErr.message.includes("image_url") || prErr.message.includes("description"))) {
        const fb2 = await client
          .from("products")
          .select("id, name, price_kes, sizes, active")
          .eq("active", true)
          .order("created_at", { ascending: false })
          .limit(3);
        prRows = fb2.data as Record<string, unknown>[] | null;
        prErr = fb2.error;
      }
    }

    const upcomingEvents: G5Event[] =
      !evErr && Array.isArray(evRows)
        ? evRows.map((row) => {
            const id = String(row.id);
            const evMeta = meta.events[id];
            const dbImg = typeof row.image_url === "string" && row.image_url ? row.image_url : undefined;
            const metaImg = typeof evMeta?.imageUrl === "string" && evMeta.imageUrl ? evMeta.imageUrl : undefined;
            return {
              id,
              title: String(row.title ?? ""),
              date: row.starts_at
                ? new Date(String(row.starts_at)).toLocaleString("en-KE", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : "Date to be announced",
              venue: typeof row.venue === "string" && row.venue ? row.venue : "Nairobi",
              status: "upcoming",
              imageUrl: dbImg || metaImg,
            };
          })
        : [];

    const products: Product[] =
      !prErr && Array.isArray(prRows)
        ? prRows.map((row) => {
            const id = String(row.id);
            const prMeta = meta.products[id];
            const dbImg =
              typeof row.image_url === "string" && row.image_url.trim()
                ? row.image_url.trim()
                : undefined;
            const metaImg =
              typeof prMeta?.imageUrl === "string" && prMeta.imageUrl.trim()
                ? prMeta.imageUrl.trim()
                : undefined;
            const dbDesc =
              typeof row.description === "string" && row.description.trim()
                ? row.description.trim()
                : undefined;
            const metaDesc =
              typeof prMeta?.description === "string" && prMeta.description.trim()
                ? prMeta.description.trim()
                : undefined;

            return {
              id,
              name: String(row.name ?? ""),
              description: dbDesc || metaDesc,
              priceKes: Number(row.price_kes) || 0,
              sizes: Array.isArray(row.sizes) && row.sizes.length > 0 ? (row.sizes as string[]) : ["One Size"],
              image: dbImg || metaImg,
            };
          })
        : [];

    const gallery: GalleryPhoto[] =
      !galRes.error && Array.isArray(galRes.data)
        ? galRes.data.map((row: Record<string, unknown>) => ({
            id: String(row.id),
            title: String(row.title ?? ""),
            caption: String(row.caption ?? ""),
            category: (row.category as GalleryPhoto["category"]) || "Studio",
            imageUrl: String(row.image_url ?? ""),
            createdAt: String(row.created_at ?? ""),
          }))
        : [];

    return { upcomingEvents, products, gallery };
  } catch {
    return { upcomingEvents: [], products: [], gallery: [] };
  }
}

export default async function Home() {
  const [episodes, { upcomingEvents, products, gallery }] = await Promise.all([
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
                      src={ev.imageUrl || "/images/studio-atmosphere.jpg"}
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
          <StaggerGroup className="shop-grid">
            {products.map((p) => {
              const productHref = `/shop/${encodeURIComponent(p.id)}`;
              return (
                <StaggerItem key={p.id}>
                  <article className="product-card paper-card">
                    <Link
                      href={productHref}
                      className="product-media product-media-link"
                      aria-label={`View ${p.name} details`}
                    >
                      {p.image ? (
                        <img
                          src={p.image}
                          alt={p.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="product-img"
                        />
                      ) : (
                        <div className="product-media-empty">
                          <ImageIcon size={26} />
                          <span className="mono">No Photo Uploaded</span>
                        </div>
                      )}
                    </Link>
                    <div className="product-body">
                      <div className="product-head-row">
                        <span className="eyebrow">G5POT Apparel</span>
                        <span className="product-price-pill">
                          {p.priceKes > 0 ? `KES ${p.priceKes.toLocaleString()}` : "TBA"}
                        </span>
                      </div>
                      <h3>
                        <Link href={productHref} className="product-title-link">
                          {p.name}
                        </Link>
                      </h3>
                      {p.description && (
                        <p className="product-excerpt">{p.description}</p>
                      )}
                      <div className="product-sizes-meta mono">
                        Sizes: {p.sizes.join(" · ")}
                      </div>
                      <div style={{ marginTop: "auto", paddingTop: "0.5rem" }}>
                        <Link href={productHref} className="btn btn-primary btn-sm" style={{ width: "100%" }}>
                          View &amp; Order <ArrowRight size={13} />
                        </Link>
                      </div>
                    </div>
                  </article>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        )}
      </section>

      {/* Studio Pictures Gallery (renders when photos are posted in Admin) */}
      {gallery.length > 0 && (
        <section className="section">
          <Reveal>
            <div className="section-head">
              <div>
                <p className="eyebrow">From The Floor</p>
                <h2 style={{ marginTop: "0.35rem" }}>Studio Pictures</h2>
              </div>
              <Link href="/about" className="section-link">
                View Full Gallery <ArrowRight size={14} />
              </Link>
            </div>
          </Reveal>

          <StaggerGroup className="grid-3">
            {gallery.map((photo) => (
              <StaggerItem key={photo.id}>
                <article className="studio-photo-card glass">
                  <div className="studio-photo-media">
                    <img
                      src={photo.imageUrl}
                      alt={photo.title || "G5POT studio photo"}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="studio-photo-body">
                    <span className="eyebrow">{photo.category}</span>
                    <h3>{photo.title || "Studio Frame"}</h3>
                    {photo.caption && <p>{photo.caption}</p>}
                  </div>
                </article>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </section>
      )}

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
