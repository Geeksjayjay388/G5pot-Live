export const metadata = { title: "Admin — G5POT LIVE", robots: { index: false } };

/**
 * Admin placeholder. Production requirements (docs/SECURITY.md):
 * proven auth library, verified email, admin 2FA, RBAC, audit logs.
 * Do not expose real admin actions until auth is wired via Supabase.
 */
export default function AdminPage() {
  return (
    <>
      <p className="eyebrow">CH 08 · Owner only</p>
      <h1 style={{ fontSize: "clamp(3rem,10vw,6rem)" }}>Admin</h1>
      <p className="notice">
        [PLACEHOLDER] Connect Supabase auth (verified email + admin 2FA + RBAC)
        before enabling. Manage episodes, events, exclusive content, products,
        live show times, inbox and RSVPs here — no code edits needed.
      </p>
      <section className="section">
        <h2>Security Report</h2>
        <div className="guide">
          <div className="guide-row"><div>Passed</div><div>Server-side validation, rate limits, chat moderation, security headers, no card storage</div></div>
          <div className="guide-row"><div>Not yet built</div><div>Aggregator payments/webhooks, signed streaming, fan accounts, admin 2FA, audit logs</div></div>
          <div className="guide-row"><div>Untested</div><div>Payment callbacks, signed-link leakage, ASVS L2 pen test, low-end Android 60fps</div></div>
        </div>
      </section>
      <section className="section">
        <h2>Roadmap</h2>
        <p>Phase 1 core pages · Phase 2 shop + aggregator payments (M-Pesa + card, no direct Daraja) · Phase 3 exclusive + live radio. See docs/ROADMAP.md.</p>
      </section>
    </>
  );
}
