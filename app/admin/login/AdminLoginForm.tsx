"use client";

import { useState } from "react";
import { requestMagicLink } from "./actions";

export default function AdminLoginForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const res = await requestMagicLink(email);
    if (res.ok) {
      setState("sent");
      setMessage("If that email is an admin, a sign-in link is on its way. Check your inbox.");
    } else {
      setState("error");
      setMessage(res.error ?? "Could not send the link. Try again.");
    }
  }

  if (state === "sent") {
    return (
      <div className="admin-card" role="status">
        <h2>Check your email</h2>
        <p>{message}</p>
        <p className="admin-muted">The link signs you in once and expires soon. No password needed.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="admin-card">
      <label htmlFor="admin-email">Admin email</label>
      <input
        id="admin-email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <button type="submit" disabled={state === "sending"} className="admin-btn">
        {state === "sending" ? "Sending…" : "Email me a sign-in link"}
      </button>
      {state === "error" && <p className="admin-error" role="alert">{message}</p>}
      <p className="admin-muted">Only allowlisted admin emails can enter. Everyone else gets nothing.</p>
    </form>
  );
}
