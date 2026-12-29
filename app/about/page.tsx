"use client";
import { useState } from "react";

export default function AboutPage() {
  const [msg, setMsg] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/booking", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: fd.get("name"), email: fd.get("email"),
        type: fd.get("type"), message: fd.get("message"),
      }),
    });
    setMsg(res.ok ? "Message received. We'll be in touch." : "Could not send — check details and try again.");
  }
  return (
    <>
      <p className="eyebrow">CH 07 · About &amp; Bookings</p>
      <h1 style={{ fontSize: "clamp(3rem,10vw,6rem)" }}>About</h1>
      <section className="section">
        <h2>The Story</h2>
        <p>[PLACEHOLDER story — what G5POT LIVE stands for, set in Admin]</p>
      </section>
      <section className="section">
        <h2>Hosts</h2>
        <div className="grid">
          {[1, 2].map((n) => (
            <article key={n} className="tape">
              <div className="tape-thumb tape-thumb-empty">[PLACEHOLDER photo]</div>
              <h3>[PLACEHOLDER host {n}]</h3>
              <p>[PLACEHOLDER bio]</p>
            </article>
          ))}
        </div>
      </section>
      <section className="section">
        <h2>Bookings &amp; Sponsorship</h2>
        {msg && <p className="notice" role="status">{msg}</p>}
        <form onSubmit={submit}>
          <label>Name<input name="name" required maxLength={100} /></label>
          <label>Email<input name="email" type="email" required /></label>
          <label>Type
            <select name="type"><option>Booking</option><option>Sponsorship</option><option>Other</option></select>
          </label>
          <label>Message<textarea name="message" required maxLength={2000} rows={5} /></label>
          <button type="submit">Send</button>
        </form>
        <p className="notice">
          Socials: <a href="https://youtube.com/@hhthepriest" target="_blank" rel="noreferrer">YouTube @hhthepriest</a> · [PLACEHOLDER other socials]
        </p>
      </section>
    </>
  );
}
