import Link from "next/link";
import { FileText, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Terms of Service — G5POT LIVE",
  description: "Terms governing use of the G5POT LIVE website, broadcasts, accounts, and merch orders.",
};

export default function TermsOfServicePage() {
  return (
    <article className="legal-shell">
      <header className="page-header">
        <p className="eyebrow">Legal · Effective December 2026</p>
        <h1>Terms of Service</h1>
        <p className="page-lead">
          By accessing G5POT LIVE, signing in, participating in Studio Chat, or placing a merch order, you agree to these terms.
        </p>
      </header>

      <div className="legal-card glass-strong">
        <div className="legal-badge-row">
          <FileText size={16} />
          <span className="eyebrow">G5POT LIVE · Platform Terms</span>
        </div>

        <section className="legal-section">
          <h2>1. Accounts &amp; Access</h2>
          <p>
            You may sign in using Google or email/password. Keep your login details secure and do not impersonate others or attempt to access restricted studio or admin areas without authorization. Admin access is granted strictly by approved team invitation.
          </p>
        </section>

        <section className="legal-section">
          <h2>2. Merch Orders &amp; Payments</h2>
          <ul>
            <li>
              <strong>Payment First:</strong> Standard customer accounts must complete payment before submitting an order and enter a valid payment confirmation reference code. Orders remain awaiting verification until confirmed by the G5POT LIVE team.
            </li>
            <li>
              <strong>Pay on Delivery:</strong> Pay on Delivery is reserved exclusively for accounts explicitly approved by G5POT LIVE.
            </li>
            <li>
              <strong>Pricing &amp; Availability:</strong> Product prices are displayed in Kenyan Shillings (KES) and verified by the server at checkout. Official order slips are generated per confirmed submission.
            </li>
          </ul>
        </section>

        <section className="legal-section">
          <h2>3. Studio Chat &amp; Community Conduct</h2>
          <p>
            Messages posted in Studio Chat must stay respectful. Links, spam, harassment, and unlawful content are prohibited and may be blocked or removed.
          </p>
        </section>

        <section className="legal-section">
          <h2>4. Broadcasts &amp; Content</h2>
          <p>
            All G5POT LIVE branding, logos, original studio media, and show artwork belong to G5POT LIVE. Embedded YouTube episodes and livestreams remain subject to YouTube&apos;s terms of service.
          </p>
        </section>

        <section className="legal-section">
          <h2>5. Updates &amp; Contact</h2>
          <p>
            We may update these terms as new features launch (such as memberships or automated checkout). Questions regarding orders, events, or these terms can be sent via our <Link href="/about">Bookings &amp; Contact</Link> page.
          </p>
        </section>

        <div className="legal-footer-actions">
          <Link href="/" className="btn btn-primary btn-sm">
            <ArrowLeft size={14} /> Back to Home
          </Link>
          <Link href="/privacy" className="btn btn-glass btn-sm">
            Read Privacy Policy
          </Link>
        </div>
      </div>
    </article>
  );
}
