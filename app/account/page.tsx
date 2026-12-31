"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Truck,
  User as UserIcon,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseBrowser } from "@/lib/supabase";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import BrandLogo from "@/components/BrandLogo";
import { savePendingReceipt } from "@/lib/order-receipt";
import type { StoredOrder } from "@/lib/orders-store";

function sanitizeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/shop";
  return raw;
}

export default function AccountPage() {
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseBrowser(), []);

  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [nextPath, setNextPath] = useState<string | null>(null);

  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [isAdmin, setIsAdmin] = useState(false);
  const [canPayOnDelivery, setCanPayOnDelivery] = useState(false);
  const [orders, setOrders] = useState<StoredOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search).get("next");
      if (p && p.startsWith("/") && !p.startsWith("//")) setNextPath(p);
    }
  }, []);

  const fetchAccountAccess = useCallback(async (activeSession: Session | null) => {
    if (!activeSession?.access_token) {
      setIsAdmin(false);
      setCanPayOnDelivery(false);
      setOrders([]);
      return;
    }
    setLoadingOrders(true);
    try {
      const res = await fetch("/api/account/access", {
        headers: { Authorization: `Bearer ${activeSession.access_token}` },
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setIsAdmin(Boolean(data.isAdmin));
        setCanPayOnDelivery(Boolean(data.canPayOnDelivery));
        setOrders(Array.isArray(data.orders) ? data.orders : []);
      }
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setBooting(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setBooting(false);
      void fetchAccountAccess(data.session);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_ev, nextSess) => {
      setSession(nextSess);
      void fetchAccountAccess(nextSess);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase, fetchAccountAccess]);

  async function handleEmailAuth(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    setNotice(null);
    setSubmitting(true);

    try {
      if (authTab === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (error) {
          setNotice({ ok: false, text: error.message });
          return;
        }
        if (data.session && nextPath) {
          router.push(sanitizeNext(nextPath));
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: { full_name: fullName.trim() },
          },
        });
        if (error) {
          setNotice({ ok: false, text: error.message });
          return;
        }
        if (data.session) {
          if (nextPath) router.push(sanitizeNext(nextPath));
        } else {
          setNotice({
            ok: true,
            text: "Account created. Check your email inbox to confirm your address, then sign in.",
          });
          setAuthTab("signin");
        }
      }
    } catch {
      setNotice({ ok: false, text: "Authentication error — please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setNotice(null);
    setIsAdmin(false);
    setCanPayOnDelivery(false);
    setOrders([]);
  }

  function openReceipt(order: StoredOrder) {
    savePendingReceipt({
      receiptNo: order.receiptNo,
      createdAt: order.createdAt,
      customerName: order.customerName,
      phone: order.phone,
      email: order.email,
      deliveryNote: order.deliveryNote,
      items: order.items,
      totalKes: order.totalKes,
      paymentMethod: order.paymentMethod,
      paymentReference: order.paymentReference,
      paymentStatus: order.paymentStatus,
    });
    // Do not replay completion animation when viewing historical order
    try {
      sessionStorage.removeItem("g5pot-receipt-animate-v1");
    } catch {
      // ignore
    }
    router.push("/shop/receipt");
  }

  const user = session?.user ?? null;
  const displayName =
    (typeof user?.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    (typeof user?.user_metadata?.name === "string" && user.user_metadata.name) ||
    user?.email ||
    "Member";
  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : typeof user?.user_metadata?.picture === "string"
        ? user.user_metadata.picture
        : "";

  if (booting) {
    return (
      <div className="auth-shell">
        <div className="auth-card glass-strong">
          <div className="ep-skel-line" style={{ width: "45%", height: 18 }} />
          <div className="ep-skel-line" style={{ width: "75%", height: 32 }} />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="auth-shell">
        <div className="auth-card glass-strong">
          <div className="auth-header">
            <div className="auth-brand-top">
              <BrandLogo className="brand-logo-auth" />
              <span className="eyebrow">Member Access</span>
            </div>
            <h1 style={{ fontSize: "clamp(2.1rem, 4.6vw, 2.9rem)", color: "var(--white)", lineHeight: 1.05 }}>
              {authTab === "signin" ? "Sign In" : "Create Account"}
            </h1>
            <p style={{ color: "var(--grey)", fontSize: "0.92rem", lineHeight: 1.55 }}>
              Sign in with Google or email to place merch orders, submit payment confirmation, and view your receipts.
            </p>
          </div>

          {notice && (
            <div className={`notice ${notice.ok ? "notice-ok" : "notice-error"}`} role="alert">
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                {notice.ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                {notice.text}
              </span>
            </div>
          )}

          <GoogleSignInButton
            nextPath={nextPath || "/account"}
            onError={(msg) => setNotice({ ok: false, text: msg })}
          />

          <div className="auth-divider">
            <span className="mono">OR WITH EMAIL</span>
          </div>

          <div className="auth-mode-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={authTab === "signin"}
              className={`auth-mode-tab ${authTab === "signin" ? "active" : ""}`}
              onClick={() => {
                setAuthTab("signin");
                setNotice(null);
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authTab === "signup"}
              className={`auth-mode-tab ${authTab === "signup" ? "active" : ""}`}
              onClick={() => {
                setAuthTab("signup");
                setNotice(null);
              }}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleEmailAuth} className="auth-form">
            {authTab === "signup" && (
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="acc-name">Full Name</label>
                <input
                  id="acc-name"
                  required
                  maxLength={100}
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                />
              </div>
            )}

            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="acc-email">Email Address</label>
              <input
                id="acc-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
              />
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="acc-pass">Password</label>
              <div className="auth-password-wrap">
                <input
                  id="acc-pass"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete={authTab === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authTab === "signup" ? "At least 6 characters" : "Your password"}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary auth-submit-btn" disabled={submitting}>
              <Mail size={15} />
              {submitting
                ? "Please wait..."
                : authTab === "signin"
                  ? "Sign In with Email"
                  : "Create Account"}
            </button>
          </form>

          <div className="auth-footnote">
            <ShieldCheck size={15} />
            <span>
              Standard accounts complete <strong>Payment First</strong> at checkout. Pay on Delivery unlocks automatically for approved accounts.
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="account-page-shell">
      <header className="page-header">
        <div className="shop-header-row">
          <div>
            <p className="eyebrow">Member Account · Verified</p>
            <h1>Account</h1>
            <p className="page-lead">
              Manage your G5POT LIVE sign-in, checkout payment privilege, and official merch order receipts.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
            {isAdmin && (
              <Link href="/admin" className="btn btn-primary btn-sm">
                <ShieldCheck size={14} /> Admin Panel
              </Link>
            )}
            <Link href="/shop" className={`btn btn-sm ${isAdmin ? "btn-glass" : "btn-primary"}`}>
              <ShoppingBag size={14} /> Go to Shop
            </Link>
            <button type="button" className="btn btn-glass btn-sm" onClick={handleSignOut}>
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="grid-2">
        <section className="glass-strong account-card">
          <div className="account-profile-row">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="account-avatar-img"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="account-avatar-fallback">
                <UserIcon size={22} />
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <p className="eyebrow">Signed In As</p>
              <h2 style={{ fontSize: "1.6rem", color: "var(--white)", marginTop: "0.15rem" }}>
                {displayName}
              </h2>
              <p className="mono" style={{ fontSize: "0.78rem", color: "var(--grey)" }}>
                {user.email}
              </p>
            </div>
          </div>

          {isAdmin && (
            <div className="account-privilege-box">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                <span className="eyebrow">Studio Access</span>
                <span className="account-badge account-badge-pod mono">
                  <ShieldCheck size={12} /> Admin Panel Enabled
                </span>
              </div>
              <p style={{ color: "var(--grey)", fontSize: "0.86rem", lineHeight: 1.55 }}>
                Your account has full G5POT LIVE Admin privileges for episodes, events, shop merch, orders, and team admin invitations.
              </p>
              <Link href="/admin" className="btn btn-primary btn-sm" style={{ justifySelf: "start" }}>
                Open Admin Panel <ArrowRight size={13} />
              </Link>
            </div>
          )}

          <div className="account-privilege-box">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
              <span className="eyebrow">Checkout Payment Rule</span>
              {canPayOnDelivery ? (
                <span className="account-badge account-badge-pod mono">
                  <Truck size={12} /> Pay on Delivery Enabled
                </span>
              ) : (
                <span className="account-badge account-badge-prepay mono">
                  <Lock size={12} /> Payment First Required
                </span>
              )}
            </div>
            <p style={{ color: "var(--grey)", fontSize: "0.86rem", lineHeight: 1.55 }}>
              {canPayOnDelivery
                ? "Your account has studio approval to choose either Payment First or Pay on Delivery at checkout."
                : "Standard accounts complete Payment First (M-Pesa / transfer confirmation code) when ordering merch. Pay on Delivery is reserved for approved accounts."}
            </p>
          </div>
        </section>

        <section className="glass-strong account-card">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <p className="eyebrow">Order Archive</p>
              <h2 style={{ fontSize: "1.6rem", color: "var(--white)", marginTop: "0.15rem" }}>
                Your Receipts ({orders.length})
              </h2>
            </div>
            <ShieldCheck size={20} color="#929292" />
          </div>

          {loadingOrders ? (
            <p style={{ color: "var(--grey)", fontSize: "0.9rem" }}>Loading your order history...</p>
          ) : orders.length === 0 ? (
            <div style={{ display: "grid", gap: "0.75rem" }}>
              <p style={{ color: "var(--grey)", fontSize: "0.9rem" }}>
                You haven&apos;t placed any merch orders yet.
              </p>
              <Link href="/shop" className="btn btn-primary btn-sm" style={{ justifySelf: "start" }}>
                Browse Shop <ArrowRight size={13} />
              </Link>
            </div>
          ) : (
            <div className="account-orders-list">
              {orders.map((ord) => (
                <div key={ord.id} className="account-order-row">
                  <div>
                    <p style={{ color: "var(--white)", fontWeight: 700 }}>
                      {ord.receiptNo} · KES {ord.totalKes.toLocaleString()}
                    </p>
                    <p className="mono" style={{ fontSize: "0.72rem", color: "var(--grey)", marginTop: "0.15rem" }}>
                      {new Date(ord.createdAt).toLocaleDateString("en-KE")} ·{" "}
                      {ord.paymentMethod === "pay_on_delivery" ? "Pay on Delivery" : "Payment First"} ·{" "}
                      {ord.paymentStatus.replace(/_/g, " ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-glass btn-sm"
                    onClick={() => openReceipt(ord)}
                  >
                    <Receipt size={13} /> View Slip
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
