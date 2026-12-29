export const metadata = { title: "Exclusive — G5POT LIVE" };

/**
 * Phase 3: paid shows. Server-side entitlement + short-lived signed streaming
 * links are required before any paid video is served — never hide-only in UI.
 */
export default function ExclusivePage() {
  return (
    <>
      <p className="eyebrow">CH 04 · Locked room</p>
      <h1 style={{ fontSize: "clamp(3rem,10vw,6rem)" }}>Exclusive</h1>
      <section className="section"><div className="grid">
        {[1, 2, 3].map((n) => (
          <article key={n} className="locked">
            <p className="eyebrow">🔒 Locked preview</p>
            <h3>[PLACEHOLDER] Exclusive show {n}</h3>
            <p>Sign up, pay, then watch. [PLACEHOLDER price]</p>
            <button disabled>Coming in Phase 3</button>
          </article>
        ))}
      </div></section>
      <p className="notice">
        Payments via aggregator (M-Pesa + card, no direct Daraja initially), confirmed
        server-side with idempotent webhooks. Paid video via protected streaming with
        short-lived signed links. Not yet wired — see docs/SECURITY.md.
      </p>
    </>
  );
}
