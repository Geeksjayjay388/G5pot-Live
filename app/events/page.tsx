"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  MapPin,
  Ticket,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { G5Event } from "@/lib/types";
import { Reveal } from "@/components/MotionPrimitives";

export default function EventsPage() {
  const [events, setEvents] = useState<G5Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"upcoming" | "past" | "all">("upcoming");
  const [statusByEvent, setStatusByEvent] = useState<
    Record<string, { ok: boolean; text: string; ref?: string } | undefined>
  >({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setLoading(false);
      return;
    }
    let active = true;
    async function loadEvents() {
      if (!supabase) return;
      const [res, metaRes] = await Promise.all([
        supabase
          .from("events")
          .select("id, title, starts_at, venue, status, image_url")
          .order("starts_at", { ascending: true, nullsFirst: false }),
        fetch("/api/catalog-meta", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : { events: {} }))
          .catch(() => ({ events: {} })),
      ]);

      const metaEvents = (metaRes?.events ?? {}) as Record<string, { imageUrl?: string | null }>;

      let rows: Record<string, unknown>[] | null = res.data as Record<string, unknown>[] | null;
      let queryErr = res.error;

      if (queryErr?.message?.includes("image_url")) {
        const fallback = await supabase
          .from("events")
          .select("id, title, starts_at, venue, status")
          .order("starts_at", { ascending: true, nullsFirst: false });
        rows = fallback.data as Record<string, unknown>[] | null;
        queryErr = fallback.error;
      }

      if (!active) return;
      if (!queryErr && Array.isArray(rows)) {
        const mapped: G5Event[] = rows.map((row) => {
          const id = String(row.id);
          const dbImg =
            typeof row.image_url === "string" && row.image_url.trim()
              ? row.image_url.trim()
              : undefined;
          const metaImg =
            typeof metaEvents[id]?.imageUrl === "string" && metaEvents[id]?.imageUrl?.trim()
              ? metaEvents[id]?.imageUrl?.trim()
              : undefined;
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
            status: row.status === "past" ? "past" : "upcoming",
            imageUrl: dbImg || metaImg,
          };
        });
        setEvents(mapped);
        if (mapped.filter((e) => e.status === "upcoming").length === 0 && mapped.length > 0) {
          setFilter("all");
        }
      }
      setLoading(false);
    }
    loadEvents();
    return () => {
      active = false;
    };
  }, []);

  async function rsvp(e: React.FormEvent<HTMLFormElement>, eventId: string) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setSubmittingId(eventId);
    setStatusByEvent((prev) => ({ ...prev, [eventId]: undefined }));

    try {
      const res = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eventId,
          name: fd.get("name"),
          email: fd.get("email"),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatusByEvent((prev) => ({
          ...prev,
          [eventId]: {
            ok: true,
            text: "You're on the guest list. We'll email event details ahead of the show.",
            ref: typeof data.reference === "string" ? data.reference : undefined,
          },
        }));
        form.reset();
      } else {
        setStatusByEvent((prev) => ({
          ...prev,
          [eventId]: {
            ok: false,
            text: data.error ?? "Could not complete your RSVP — check your details and try again.",
          },
        }));
      }
    } catch {
      setStatusByEvent((prev) => ({
        ...prev,
        [eventId]: { ok: false, text: "Network error — please try again." },
      }));
    } finally {
      setSubmittingId(null);
    }
  }

  const upcomingCount = events.filter((e) => e.status === "upcoming").length;
  const pastCount = events.filter((e) => e.status === "past").length;
  const visible = filter === "all" ? events : events.filter((e) => e.status === filter);

  return (
    <>
      <header className="page-header">
        <p className="eyebrow">03 · Tickets &amp; Live Sessions</p>
        <h1>Events</h1>
        <p className="page-lead">
          Reserve your seat for live G5POT studio recordings, pop-up broadcasts, and audience sessions.
        </p>
      </header>

      {events.length > 0 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.5rem",
            marginBottom: "1.75rem",
          }}
        >
          {(
            [
              { id: "upcoming", label: `Upcoming (${upcomingCount})` },
              { id: "past", label: `Past (${pastCount})` },
              { id: "all", label: `All (${events.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`btn btn-sm ${filter === tab.id ? "btn-primary" : "btn-glass"}`}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div
          className="glass"
          style={{
            borderRadius: "var(--r-xl)",
            padding: "3rem",
            display: "grid",
            placeItems: "center",
            gap: "0.75rem",
          }}
        >
          <Loader2 size={22} className="spin-icon" color="#f2f0eb" />
          <p className="eyebrow">Loading Events</p>
        </div>
      ) : visible.length === 0 ? (
        <Reveal>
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

              <h3 className="pass-title">
                {filter === "past"
                  ? "The Tape Vault Is Still Filling Up"
                  : "No Current Event — The Mics Are Cooling Off"}
              </h3>

              <p className="mono" style={{ fontSize: "0.82rem", color: "#bdbab2", maxWidth: "54ch", lineHeight: 1.65 }}>
                {filter === "past"
                  ? "No completed live audience passes are archived here yet. Check back after our next room."
                  : "No live room on the board right now. While we set up the next night, catch the latest unfiltered broadcasts on demand."}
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
        </Reveal>
      ) : (
        <div style={{ display: "grid", gap: "1.85rem" }}>
          {visible.map((ev, i) => {
            const notice = statusByEvent[ev.id];
            const isUpcoming = ev.status === "upcoming";
            return (
              <Reveal key={ev.id} delay={i * 0.06}>
                <article className="pass-ticket">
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
                        G5POT LIVE · {isUpcoming ? "Live Session" : "Archived Pass"}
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
                      <div className="pass-meta-item">
                        <span className="pass-meta-label">
                          <Ticket size={12} /> Entry
                        </span>
                        <span className="pass-meta-value">
                          {isUpcoming ? "RSVP Guest List" : "Closed"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pass-stub">
                    {isUpcoming ? (
                      <form onSubmit={(e) => rsvp(e, ev.id)} style={{ display: "grid", gap: "0.85rem" }}>
                        <div className="pass-stub-head">
                          <span className="pass-stamp">Admit One</span>
                          <Ticket size={18} color="#0b0b0b" />
                        </div>

                        {notice && (
                          <div
                            className={`notice ${notice.ok ? "notice-ok" : "notice-error"}`}
                            role="status"
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: "0.5rem",
                              padding: "0.7rem 0.85rem",
                              fontSize: "0.78rem",
                            }}
                          >
                            {notice.ok ? (
                              <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                            ) : (
                              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                            )}
                            <div>
                              <span>{notice.text}</span>
                              {notice.ref && (
                                <p className="mono" style={{ marginTop: "0.3rem", fontSize: "0.7rem", fontWeight: 700 }}>
                                  Pass Ref: {notice.ref}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="field" style={{ marginBottom: 0 }}>
                          <label htmlFor={`rsvp-name-${ev.id}`}>Full Name</label>
                          <input
                            id={`rsvp-name-${ev.id}`}
                            name="name"
                            required
                            maxLength={100}
                            placeholder="Your full name"
                          />
                        </div>

                        <div className="field" style={{ marginBottom: 0 }}>
                          <label htmlFor={`rsvp-email-${ev.id}`}>Email</label>
                          <input
                            id={`rsvp-email-${ev.id}`}
                            name="email"
                            type="email"
                            required
                            placeholder="you@example.com"
                          />
                        </div>

                        <button
                          type="submit"
                          className="btn btn-primary btn-sm"
                          style={{ width: "100%" }}
                          disabled={submittingId === ev.id}
                        >
                          {submittingId === ev.id ? "Reserving..." : "Confirm RSVP"}
                        </button>

                        <div className="pass-barcode" aria-hidden="true" />
                      </form>
                    ) : (
                      <>
                        <div className="pass-stub-head">
                          <span className="pass-stamp">Ended</span>
                          <Ticket size={18} color="#0b0b0b" />
                        </div>

                        <div style={{ display: "grid", gap: "0.45rem" }}>
                          <span className="eyebrow">Archived Event</span>
                          <h4>Session Ended</h4>
                          <p style={{ color: "#4b4942", fontSize: "0.86rem", lineHeight: 1.55 }}>
                            This broadcast session has concluded. Watch replays on the archive.
                          </p>
                        </div>

                        <Link href="/episodes" className="btn btn-glass btn-sm" style={{ width: "100%" }}>
                          Watch Replays <ArrowRight size={13} />
                        </Link>

                        <div className="pass-barcode" aria-hidden="true" />
                      </>
                    )}
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      )}
    </>
  );
}
