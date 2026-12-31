import { Lock, Radio, Sparkles, Clock } from "lucide-react";
import ExclusiveWaitlist from "@/components/ExclusiveWaitlist";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/MotionPrimitives";

export const metadata = { title: "Exclusive — G5POT LIVE" };

const SESSIONS = [
  {
    code: "01",
    title: "Uncut Studio Sessions",
    summary: "Full-length unedited studio tapes and post-show conversations reserved for members.",
    Icon: Radio,
  },
  {
    code: "02",
    title: "Early Broadcast Drops",
    summary: "Stream selected episodes and visual cuts before they release on public channels.",
    Icon: Clock,
  },
  {
    code: "03",
    title: "Live Q&A Archives",
    summary: "Behind-the-scenes clips, guest Q&As, and private audience moments from G5POT events.",
    Icon: Sparkles,
  },
];

export default function ExclusivePage() {
  return (
    <>
      <header className="page-header">
        <p className="eyebrow">04 · Members Room</p>
        <h1>Exclusive</h1>
        <p className="page-lead">
          Members-only broadcasts, uncut studio sessions, and private archive drops. Join the waitlist to get first access when memberships open.
        </p>
      </header>

      <StaggerGroup className="grid-3">
        {SESSIONS.map(({ code, title, summary, Icon }) => (
          <StaggerItem key={code}>
            <article className="locked-card glass">
              <img
                src="/images/studio-atmosphere.jpg"
                alt=""
                className="locked-backdrop"
                referrerPolicy="no-referrer"
              />
              <div className="locked-overlay">
                <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  <Lock size={13} color="#929292" />
                  <span className="eyebrow">Members · {code}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Icon size={16} color="#cbc8c0" />
                  <h3>{title}</h3>
                </div>
                <p style={{ color: "#bcb9b2", fontSize: "0.88rem", lineHeight: 1.55 }}>
                  {summary}
                </p>
                <span className="eyebrow" style={{ marginTop: "0.35rem", opacity: 0.78 }}>
                  Opening Soon
                </span>
              </div>
            </article>
          </StaggerItem>
        ))}
      </StaggerGroup>

      <section className="section">
        <Reveal>
          <ExclusiveWaitlist />
        </Reveal>
      </section>
    </>
  );
}
