import Link from "next/link";
import { ShieldCheck, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — G5POT LIVE",
  description: "How G5POT LIVE collects, uses, and protects your account, order, and inquiry data.",
};

export default function PrivacyPolicyPage() {
  return (
    <article className="legal-shell">
      <header className="page-header">
        <p className="eyebrow">Legal · Effective December 2026</p>
        <h1>Privacy Policy</h1>
        <p className="page-lead">
          How G5POT LIVE handles information when you sign in, watch broadcasts, send messages, RSVP for events, or order merch.
        </p>
      </header>

      <div className="legal-card glass-strong">
        <div className="legal-badge-row">
          <ShieldCheck size={16} />
          <span className="eyebrow">G5POT LIVE · Data Protection Summary</span>
        </div>

        <section className="legal-section">
          <h2>1. Information We Collect</h2>
          <ul>
            <li>
              <strong>Account &amp; Sign-In Details:</strong> When you sign in with Google or email, we receive your name, email address, and profile avatar (if provided by Google) to create and verify your account.
            </li>
            <li>
              <strong>Merch Orders:</strong> When you place an order on the Shop, we collect your delivery name, phone/M-Pesa number, email, optional delivery note, items ordered, and payment confirmation reference (or Pay-on-Delivery status for approved accounts).
            </li>
            <li>
              <strong>RSVPs, Bookings &amp; Chat:</strong> Details submitted through event RSVP forms, the About/Bookings contact form, or Studio Chat on the Live page.
            </li>
          </ul>
        </section>

        <section className="legal-section">
          <h2>2. How We Use Your Information</h2>
          <ul>
            <li>To authenticate your account and show your personal order receipts and checkout eligibility.</li>
            <li>To verify payments, process merch orders, and coordinate pickup or delivery.</li>
            <li>To respond to booking, sponsorship, and event RSVP requests.</li>
            <li>To moderate and display live Studio Chat messages and protect the site from spam or abuse.</li>
          </ul>
        </section>

        <section className="legal-section">
          <h2>3. Storage &amp; Third-Party Services</h2>
          <p>
            Authentication and database records are handled securely through Supabase. Sign-in with Google is processed through Google OAuth 2.0 using only basic profile scopes (email, name, and avatar). Public episodes and livestreams are embedded directly from YouTube. We do not sell, rent, or trade your personal information to third-party advertisers.
          </p>
        </section>

        <section className="legal-section">
          <h2>4. Security &amp; Retention</h2>
          <p>
            Protected routes and admin controls require verified server-side authentication. Account, order, and inquiry records are retained only as long as needed to provide the service, keep order receipts accurate, and meet legal obligations.
          </p>
        </section>

        <section className="legal-section">
          <h2>5. Your Choices &amp; Deletion Requests</h2>
          <p>
            You may sign out anytime from your <Link href="/account">Account</Link> page. To request updates or deletion of your account data, reach out through our <Link href="/about">Bookings &amp; Contact</Link> page with the email address linked to your account.
          </p>
        </section>

        <div className="legal-footer-actions">
          <Link href="/" className="btn btn-primary btn-sm">
            <ArrowLeft size={14} /> Back to Home
          </Link>
          <Link href="/terms" className="btn btn-glass btn-sm">
            Read Terms of Service
          </Link>
        </div>
      </div>
    </article>
  );
}
