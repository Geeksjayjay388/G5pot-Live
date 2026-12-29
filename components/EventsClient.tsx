"use client";
import { useState } from "react";
import type { G5Event } from "@/lib/types";

export default function EventsClient({ events }: { events: G5Event[] }) {
  const [msg, setMsg] = useState("");
  async function rsvp(e: React.FormEvent<HTMLFormElement>, eventId: string) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/rsvp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eventId, name: fd.get("name"), email: fd.get("email") }),
    });
    setMsg(res.ok ? "RSVP received." : "Could not RSVP — check details and try again.");
  }
  return (
    <>
      {msg && <p className="notice" role="status">{msg}</p>}
      <section className="section"><div className="grid">
        {events.map((ev) => (
          <article key={ev.id} className="ticket">
            <small className="eyebrow">{ev.status} · Admit one</small>
            <h3>{ev.title}</h3>
            <p>{ev.date} · {ev.venue}</p>
            {ev.placeholder && <div className="tape-thumb tape-thumb-empty" style={{ marginTop: "1rem" }}>[PLACEHOLDER photo]</div>}
            {ev.status === "upcoming" && (
              <form className="stub" onSubmit={(e) => rsvp(e, ev.id)}>
                <label>Name<input name="name" required maxLength={100} /></label>
                <label>Email<input name="email" type="email" required /></label>
                <button type="submit">RSVP / Ticket</button>
              </form>
            )}
          </article>
        ))}
      </div></section>
    </>
  );
}
