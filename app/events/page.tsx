"use client";
import { useEffect, useState } from "react";
import { Calendar, MapPin, Ticket, CheckCircle2, AlertCircle } from "lucide-react";
import { PLACEHOLDER_EVENTS } from "@/lib/placeholders";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { G5Event } from "@/lib/types";
import { Reveal } from "@/components/MotionPrimitives";

export default function EventsPage() {
  const [events, setEvents] = useState<G5Event[]>(PLACEHOLDER_EVENTS);
  const [isLiveDb, setIsLiveDb] = useState(false);
  const [statusByEvent, setStatusByEvent] = useState<
    Record<string, { ok: boolean; text: string } | undefined>
  >({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    let active = true;
    supabase
      .from("events")
      .select("id, title, starts_at, venue, status")
      .order("starts_at", { ascending: true, nullsFirst: false })
      .then(({ data, error }) => {
        if (!active || error || !data || data.length === 0) return;
        const mapped: G5Event[] = data.map((row) => ({
          id: String(row.id),
          title: row.title,
          date: row.starts_at
            ? new Date(row.starts_at).toLocaleString("en-KE", {
                dateStyle: "medium",
                timeStyle: "short",
              })
            : "Date TBA",
          venue: row.venue || "Venue TBA",
          status: row.status === "past" ? "past" : "upcoming",
        }));
        setEvents(mapped);
        setIsLiveDb(true);
      });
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
          [eventId]: { ok: true, text: "RSVP received. We'll follow up with details." },
        }));
        form.reset();
      } else {
        setStatusByEvent((prev) => ({
          ...prev,
          [eventId]: {
            ok: false,
            text: data.error ?? "Could not RSVP — check details and try again.",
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

  return (
    <>
      <header className="page-header">
        <p className="eyebrow">03 · Tickets &amp; Live Sessions</p>
        <h1>Events</h1>
        <p className="page-lead">
          {isLiveDb
            ? "Upcoming passes and past live audience recordings synced directly from Admin."
            : "Physical admission passes and live audience recordings. Event details below are marked placeholders until configured in Admin."}
        </p>
      </header>

      <div style={{ display: "grid", gap: "1.75rem" }}>
        {events.map((ev, i) => {
          const notice = statusByEvent[ev.id];
          const isUpcoming = ev.status === "upcoming";
          return (
            <Reveal key={ev.id} delay={i * 0.08}>
              <article className="ticket-card glass">
                <div className="ticket-main">
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: "0.65rem",
                    }}
                  >
                    <Ticket size={14} color="#929292" />
                    <span className="eyebrow">
                      Pass {String(i + 1).padStart(2, "0")} · {ev.status} · Admit One
                    </span>
                  </div>

                  <h3>{ev.title}</h3>

                  <div
                    className="mono"
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0.6rem 1.4rem",
                      fontSize: "0.8rem",
                      color: "#c5c2bb",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                      <Calendar size={14} color="#929292" />
                      {ev.date}
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                      <MapPin size={14} color="#929292" />
                      {ev.venue}
                    </span>
                  </div>

                  <div className="ticket-visual">
                    <span>[Event Artwork — Upload in Admin]</span>
                  </div>
                </div>

                <div className="ticket-stub">
                  {isUpcoming ? (
                    <form onSubmit={(e) => rsvp(e, ev.id)}>
                      <p className="eyebrow" style={{ marginBottom: "1rem" }}>
                        Reserve Admission
                      </p>

                      {notice && (
                        <div
                          className={`notice ${notice.ok ? "notice-ok" : "notice-error"}`}
                          role="status"
                          style={{
                            marginBottom: "1rem",
                            display: "flex",
                            alignItems: "flex-start",
                            gap: "0.5rem",
                            padding: "0.75rem 0.9rem",
                            fontSize: "0.8rem",
                          }}
                        >
                          {notice.ok ? (
                            <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                          ) : (
                            <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                          )}
                          <span>{notice.text}</span>
                        </div>
                      )}

                      <div className="field">
                        <label htmlFor={`rsvp-name-${ev.id}`}>Full Name</label>
                        <input
                          id={`rsvp-name-${ev.id}`}
                          name="name"
                          required
                          maxLength={100}
                          placeholder="Your name"
                        />
                      </div>

                      <div className="field">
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
                        className="btn btn-primary"
                        style={{ width: "100%" }}
                        disabled={submittingId === ev.id}
                      >
                        {submittingId === ev.id ? "Sending..." : "RSVP / Ticket"}
                      </button>
                    </form>
                  ) : (
                    <div style={{ display: "grid", gap: "0.5rem" }}>
                      <p className="eyebrow">Archived Event</p>
                      <p style={{ color: "var(--grey)", fontSize: "0.9rem" }}>
                        This broadcast session has concluded. Check upcoming passes above.
                      </p>
                    </div>
                  )}
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>
    </>
  );
}
