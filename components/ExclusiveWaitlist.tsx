"use client";
import { useState } from "react";
import { CheckCircle2, Mail, AlertCircle } from "lucide-react";

export default function ExclusiveWaitlist() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Exclusive Waitlist",
          email: trimmed,
          type: "Other",
          message: "Joined the Exclusive Members Room waitlist.",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not join the waitlist right now.");
        return;
      }
      setSubmitted(true);
      setEmail("");
    } catch {
      setError("Network error — please try again.");
    } finally {
      setSending(false);
    }
  }

  if (submitted) {
    return (
      <div
        className="notice notice-ok"
        role="status"
        style={{ display: "flex", alignItems: "flex-start", gap: "0.65rem" }}
      >
        <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <p style={{ color: "var(--white)", fontWeight: 600 }}>You&apos;re on the waitlist</p>
          <p style={{ marginTop: "0.2rem", fontSize: "0.84rem" }}>
            We&apos;ll notify you as soon as G5POT Exclusive memberships open.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="glass"
      style={{
        padding: "clamp(1.4rem, 3vw, 2rem)",
        borderRadius: "var(--r-xl)",
        display: "grid",
        gap: "1rem",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <Mail size={15} color="#929292" />
        <span className="eyebrow">Early Access</span>
      </div>
      <h2 style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)", color: "var(--white)" }}>
        Get Notified When Exclusive Opens
      </h2>
      <p style={{ color: "#bcb9b2", fontSize: "0.92rem", maxWidth: "58ch" }}>
        Leave your email for early invites to uncut studio sessions, live Q&amp;As, and members-only drops.
      </p>

      {error && (
        <div
          className="notice notice-error"
          role="alert"
          style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
        >
          <AlertCircle size={15} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
          aria-label="Email address for exclusive waitlist"
          style={{ flex: "1 1 240px", margin: 0 }}
        />
        <button type="submit" className="btn btn-primary" disabled={sending}>
          {sending ? "Joining..." : "Join Waitlist"}
        </button>
      </div>
    </form>
  );
}
