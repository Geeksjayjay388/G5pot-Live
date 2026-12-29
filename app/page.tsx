import Link from "next/link";
import { getEpisodes, getEvents, getProducts } from "@/lib/data";
import { SCHEDULE } from "@/lib/placeholders";
import EpisodeTape from "@/components/EpisodeTape";
import HeroMic from "@/components/HeroMic";

export const revalidate = 3600;

export default async function Home() {
  const [episodes, events, products] = await Promise.all([getEpisodes(6), getEvents(), getProducts()]);
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow">The Broadcast</p>
          <h1>G5POT<span>LIVE</span></h1>
          <p className="hero-tagline">raw conversations, live energy, no script</p>
          <div className="hero-ctas">
            <Link href="/live" className="pill pill-solid">Live &amp; schedule</Link>
            <Link href="/episodes" className="pill pill-outline">Watch episodes</Link>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true"><HeroMic /></div>
      </section>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {Array.from({ length: 8 }).map((_, i) => (
            <span key={i}>G5POT LIVE + NO SCRIPT + ALL ENERGY +&nbsp;</span>
          ))}
        </div>
      </div>

      <section className="section guide-section">
        <div className="guide-head">
          <h2>Programme Guide</h2>
          <Link href="/live" className="guide-live-link">Live page</Link>
        </div>
        <div className="guide" role="table" aria-label="Programme guide">
          <div className="guide-header" role="row">
            <span role="columnheader">Time</span>
            <span role="columnheader">Programme</span>
            <span role="columnheader" className="guide-status">Status</span>
          </div>
          {SCHEDULE.map((s, i) => (
            <div key={s.day} role="row" className={`guide-row ${i === 0 ? "live" : ""}`}>
              <span role="cell" className="guide-time">{s.day} · {s.time}</span>
              <span role="cell" className="guide-show">{s.show}</span>
              <span role="cell" className="guide-status">
                {i === 0 ? <span className="on-air"><i />NEXT / LIVE</span> : "[PLACEHOLDER]"}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>Latest Tapes</h2>
        <div className="grid">
          {episodes.map((ep, i) => <EpisodeTape key={ep.id} episode={ep} index={i} />)}
        </div>
        <p style={{ marginTop: "1rem" }}><Link href="/episodes">All episodes →</Link></p>
      </section>

      <section className="section">
        <h2>Upcoming Events</h2>
        <div className="grid">
          {events.filter((e) => e.status === "upcoming").map((e) => (
            <article key={e.id} className="ticket">
              <small className="eyebrow">Admit one</small>
              <h3>{e.title}</h3>
              <p>{e.date} · {e.venue}</p>
              <div className="stub"><Link href="/events">RSVP →</Link></div>
            </article>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>Featured Merch</h2>
        <div className="grid">
          {products.map((p) => (
            <article key={p.id} className="tape">
              <div className="tape-thumb tape-thumb-empty">[PLACEHOLDER photo]</div>
              <h3>{p.name}</h3>
              <p>KES {p.priceKes.toLocaleString()}{p.placeholder ? " [PLACEHOLDER price]" : ""}</p>
              <Link href="/shop">Shop →</Link>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
