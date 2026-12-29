"use client";
import { useState } from "react";
import { SCHEDULE } from "@/lib/placeholders";

interface ChatMsg { name: string; text: string; at: string }

export default function LivePage() {
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [error, setError] = useState("");

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: fd.get("name"), text: fd.get("text") }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? "Message rejected."); return; }
    setError("");
    setMsgs((m) => [...m.slice(-49), data.message]);
    form.reset();
  }

  return (
    <>
      <p className="eyebrow">CH 05 · Live radio</p>
      <h1 style={{ fontSize: "clamp(3rem,10vw,6rem)" }}>Live</h1>
      <p className="on-air"><i /> ON AIR [PLACEHOLDER status — wire to radio stream]</p>
      <div className="waveform" aria-hidden="true" style={{ margin: "1rem 0" }}>
        {Array.from({ length: 40 }).map((_, i) => <span key={i} style={{ animationDelay: `${i * 60}ms` }} />)}
      </div>
      <button disabled>▶ Radio player [PLACEHOLDER — set RADIO_STREAM_URL]</button>

      <section className="section">
        <h2>Schedule</h2>
        <div className="guide">
          {SCHEDULE.map((s) => (
            <div key={s.day} className="guide-row">
              <div><small>{s.day}</small><div>{s.show}</div></div>
              <div>{s.time}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>Studio Chat</h2>
        <div className="chat" aria-live="polite">
          {msgs.length === 0 && <p><small>No messages yet. Say something.</small></p>}
          {msgs.map((m, i) => <p key={i}><small>{m.name}</small> {m.text}</p>)}
        </div>
        {error && <p className="notice" role="alert">{error}</p>}
        <form onSubmit={send} style={{ marginTop: "1rem" }}>
          <label>Name<input name="name" required maxLength={40} /></label>
          <label>Message<input name="text" required maxLength={280} /></label>
          <button type="submit">Send</button>
        </form>
        <p className="notice">Moderated: slow-mode + link-spam blocked server-side. See /api/chat.</p>
      </section>
    </>
  );
}
