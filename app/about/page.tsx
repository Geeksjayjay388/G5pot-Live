"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Send, CheckCircle2, AlertCircle, ExternalLink, Radio, Calendar, ArrowRight, X } from "lucide-react";
import { SCHEDULE } from "@/lib/placeholders";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { GalleryPhoto, ProgramSlot } from "@/lib/types";
import { Reveal } from "@/components/MotionPrimitives";

const DEFAULT_GUIDE_SLOTS: ProgramSlot[] = SCHEDULE.map((s, idx) => ({
  id: `slot-${idx + 1}`,
  day: s.day,
  show: s.show,
  time: s.time,
  format: "live",
}));

export default function AboutPage() {
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [gallery, setGallery] = useState<GalleryPhoto[]>([]);
  const [activePhoto, setActivePhoto] = useState<GalleryPhoto | null>(null);
  const [programGuide, setProgramGuide] = useState<ProgramSlot[]>(DEFAULT_GUIDE_SLOTS);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    let active = true;
    supabase
      .from("gallery_photos")
      .select("id, title, caption, category, image_url, created_at")
      .order("created_at", { ascending: false })
      .limit(24)
      .then(({ data, error }) => {
        if (!active || error || !Array.isArray(data)) return;
        setGallery(
          data.map((row) => ({
            id: String(row.id),
            title: String(row.title ?? ""),
            caption: String(row.caption ?? ""),
            category: (row.category as GalleryPhoto["category"]) || "Studio",
            imageUrl: String(row.image_url ?? ""),
            createdAt: String(row.created_at ?? ""),
          })),
        );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/program-guide", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.items) || data.items.length === 0) return;
        setProgramGuide(data.items as ProgramSlot[]);
      })
      .catch(() => {
        // Keep default lineup cleanly
      });
    return () => {
      active = false;
    };
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setSending(true);
    setNotice(null);

    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"),
          email: fd.get("email"),
          type: fd.get("type"),
          message: fd.get("message"),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setNotice({ ok: true, text: "Inquiry received. Our studio team will follow up shortly." });
        form.reset();
      } else {
        setNotice({
          ok: false,
          text: data.error ?? "Could not send — check your details and try again.",
        });
      }
    } catch {
      setNotice({ ok: false, text: "Network error — please try again." });
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <header className="page-header">
        <p className="eyebrow">07 · About &amp; Bookings</p>
        <h1>About</h1>
        <p className="page-lead">
          Listen. Watch. Be Part. Unfiltered broadcast conversations, weekly live shows, and direct booking inquiries for G5POT LIVE.
        </p>
      </header>

      {/* Asymmetric Brand Story + Studio Plate */}
      <Reveal>
        <section className="editorial-split">
          <div
            className="paper-card"
            style={{
              padding: "clamp(1.6rem, 3.5vw, 2.75rem)",
              borderRadius: "var(--r-xl)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: "1rem",
            }}
          >
            <p className="eyebrow">The Station</p>
            <h2 style={{ fontSize: "clamp(2rem, 4vw, 3rem)" }}>
              Unfiltered Conversations. Real Culture.
            </h2>
            <p style={{ color: "#3d3b35", maxWidth: "56ch", lineHeight: 1.75 }}>
              G5POT LIVE is an independent digital broadcast platform bringing raw discussion, culture, comedy, and community together across weekly livestreamed shows. Catch every broadcast live or on demand through our archive and YouTube channel.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", paddingTop: "0.75rem", alignItems: "center" }}>
              <a
                href="https://youtube.com/@hhthepriest"
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary btn-sm"
              >
                YouTube @hhthepriest <ExternalLink size={13} />
              </a>
              <Link href="/episodes" className="section-link">
                Browse Archive <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          <div className="studio-plate">
            <img
              src="/images/studio-atmosphere.jpg"
              alt="G5POT studio desk and microphone"
              referrerPolicy="no-referrer"
            />
          </div>
        </section>
      </Reveal>

      {/* Real Weekly Show Lineup */}
      <section className="section">
        <Reveal>
          <div className="section-head">
            <div>
              <p className="eyebrow">On The Mic</p>
              <h2 style={{ marginTop: "0.35rem" }}>Broadcast Lineup</h2>
            </div>
            <Link href="/live" className="section-link">
              Live Console <ArrowRight size={14} />
            </Link>
          </div>
        </Reveal>

        <div className="grid-3">
          {programGuide.map((slot, i) => (
            <Reveal key={slot.id} delay={i * 0.05}>
              <article
                className="glass"
                style={{
                  borderRadius: "var(--r-lg)",
                  padding: "1.4rem 1.5rem",
                  display: "grid",
                  gap: "0.55rem",
                  height: "100%",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <Calendar size={12} /> {slot.day}
                  </span>
                  <Radio size={14} color="#929292" />
                </div>
                <h3 style={{ fontSize: "1.45rem", color: "var(--white)" }}>{slot.show}</h3>
                <p style={{ color: "var(--grey)", fontSize: "0.86rem" }}>
                  {slot.format === "recorded"
                    ? "Pre-recorded edition available on demand."
                    : "Streamed live on G5POT LIVE & @hhthepriest."}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Bookings & Sponsorship Form */}
      <section className="section">
        <Reveal>
          <div className="section-head">
            <div>
              <p className="eyebrow">Inquiries</p>
              <h2 style={{ marginTop: "0.35rem" }}>Bookings &amp; Sponsorship</h2>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <form
            onSubmit={submit}
            className="glass"
            style={{
              maxWidth: "740px",
              padding: "clamp(1.5rem, 3.5vw, 2.4rem)",
              borderRadius: "var(--r-xl)",
            }}
          >
            {notice && (
              <div
                className={`notice ${notice.ok ? "notice-ok" : "notice-error"}`}
                role="status"
                style={{
                  marginBottom: "1.25rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.55rem",
                }}
              >
                {notice.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                <span>{notice.text}</span>
              </div>
            )}

            <div className="grid-2" style={{ gap: "0 1rem" }}>
              <div className="field">
                <label htmlFor="bk-name">Name</label>
                <input
                  id="bk-name"
                  name="name"
                  required
                  maxLength={100}
                  placeholder="Your name or organization"
                />
              </div>
              <div className="field">
                <label htmlFor="bk-email">Email</label>
                <input
                  id="bk-email"
                  name="email"
                  type="email"
                  required
                  placeholder="you@example.com"
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="bk-type">Inquiry Type</label>
              <select id="bk-type" name="type">
                <option>Booking</option>
                <option>Sponsorship</option>
                <option>Other</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="bk-message">Message</label>
              <textarea
                id="bk-message"
                name="message"
                required
                maxLength={2000}
                rows={5}
                placeholder="Share event dates, collaboration details, or questions..."
              />
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "1rem",
              }}
            >
              <button type="submit" className="btn btn-primary" disabled={sending}>
                <Send size={14} />
                {sending ? "Sending..." : "Send Inquiry"}
              </button>
              <span className="eyebrow">Direct Studio Inbox</span>
            </div>
          </form>
        </Reveal>
      </section>

      {/* Studio Gallery (populated from Admin Pictures tab) */}
      {gallery.length > 0 && (
        <section className="section">
          <Reveal>
            <div className="section-head">
              <div>
                <p className="eyebrow">Visual Archive</p>
                <h2 style={{ marginTop: "0.35rem" }}>Studio Pictures</h2>
              </div>
              <span className="eyebrow">{gallery.length} Frames</span>
            </div>
          </Reveal>

          <div className="grid-3">
            {gallery.map((photo, idx) => (
              <Reveal key={photo.id} delay={idx * 0.04}>
                <button
                  type="button"
                  className="studio-photo-card glass"
                  onClick={() => setActivePhoto(photo)}
                  style={{ textAlign: "left", width: "100%", cursor: "pointer" }}
                >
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
                </button>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Lightbox Preview */}
      {activePhoto && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title || "Studio picture preview"}
          onClick={() => setActivePhoto(null)}
        >
          <div className="lightbox-card glass-strong" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="player-icon-btn lightbox-close"
              onClick={() => setActivePhoto(null)}
              aria-label="Close picture preview"
            >
              <X size={18} />
            </button>
            <img
              src={activePhoto.imageUrl}
              alt={activePhoto.title || "Studio picture"}
              className="lightbox-img"
              referrerPolicy="no-referrer"
            />
            <div className="lightbox-meta">
              <span className="eyebrow">{activePhoto.category}</span>
              <h3 style={{ color: "var(--white)", fontSize: "1.45rem", marginTop: "0.2rem" }}>
                {activePhoto.title || "Studio Frame"}
              </h3>
              {activePhoto.caption && (
                <p style={{ color: "var(--grey)", fontSize: "0.9rem", marginTop: "0.25rem" }}>
                  {activePhoto.caption}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
