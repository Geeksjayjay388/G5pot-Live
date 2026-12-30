"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import BrandLogo from "./BrandLogo";
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  LogOut,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  KeyRound,
  Copy,
  Check,
  LayoutDashboard,
  MessageSquare,
  Ticket,
  Radio,
  ShoppingBag,
  Tv,
  RefreshCw,
} from "lucide-react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseBrowser } from "@/lib/supabase";

type AuthMode = "signin" | "reset";
type AdminTab = "overview" | "rsvps" | "messages" | "security" | "roadmap";

interface RsvpRow {
  id: string;
  event_id: string;
  name: string;
  email: string;
  created_at: string;
}

interface MessageRow {
  id: string;
  name: string;
  email: string;
  type: string;
  message: string;
  created_at: string;
}

interface MfaFactor {
  id: string;
  friendly_name?: string;
  factor_type: string;
  status: string;
}

export default function AdminConsole() {
  const supabase = useMemo(() => getSupabaseBrowser(), []);

  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<"admin" | "fan" | "unknown">("unknown");
  const [mfaChallengeFactorId, setMfaChallengeFactorId] = useState<string | null>(null);

  // Auth form state
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Workspace state
  const [tab, setTab] = useState<AdminTab>("overview");
  const [counts, setCounts] = useState<{
    episodes: number | null;
    events: number | null;
    products: number | null;
    rsvps: number | null;
    messages: number | null;
  }>({ episodes: null, events: null, products: null, rsvps: null, messages: null });
  const [rsvps, setRsvps] = useState<RsvpRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // MFA Enrollment state (Security tab)
  const [factors, setFactors] = useState<MfaFactor[]>([]);
  const [enrollData, setEnrollData] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [enrollCode, setEnrollCode] = useState("");
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const loadRoleAndMfa = useCallback(
    async (activeSession: Session | null) => {
      if (!supabase || !activeSession?.user) {
        setRole("unknown");
        setMfaChallengeFactorId(null);
        setFactors([]);
        return;
      }

      // Check MFA assurance level
      try {
        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        const { data: listed } = await supabase.auth.mfa.listFactors();
        const verifiedTotp = (listed?.totp ?? []).filter((f) => f.status === "verified");
        setFactors(listed?.totp ?? []);

        if (aal && aal.nextLevel === "aal2" && aal.currentLevel === "aal1" && verifiedTotp[0]) {
          setMfaChallengeFactorId(verifiedTotp[0].id);
        } else {
          setMfaChallengeFactorId(null);
        }
      } catch {
        setMfaChallengeFactorId(null);
      }

      // Check profile role (defaults safely to 'fan' if row missing or schema not run)
      try {
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", activeSession.user.id)
          .maybeSingle();

        if (error) {
          setRole("unknown");
        } else if (profile?.role === "admin") {
          setRole("admin");
        } else {
          setRole("fan");
        }
      } catch {
        setRole("unknown");
      }
    },
    [supabase]
  );

  const loadWorkspaceData = useCallback(async () => {
    if (!supabase || !session?.user) return;
    setLoadingData(true);
    setDataError(null);
    try {
      const [ep, ev, pr, rs, ms] = await Promise.all([
        supabase.from("episodes").select("id", { count: "exact", head: true }),
        supabase.from("events").select("id", { count: "exact", head: true }),
        supabase.from("products").select("id", { count: "exact", head: true }),
        supabase.from("rsvps").select("*").order("created_at", { ascending: false }).limit(25),
        supabase.from("messages").select("*").order("created_at", { ascending: false }).limit(25),
      ]);

      const firstErr = ep.error || ev.error || pr.error;
      if (firstErr && firstErr.code === "PGRST205") {
        setDataError(
          "Database tables are not migrated yet. Connect GitHub to Supabase or run supabase/schema.sql in the SQL Editor."
        );
      }

      setCounts({
        episodes: ep.error ? null : ep.count ?? 0,
        events: ev.error ? null : ev.count ?? 0,
        products: pr.error ? null : pr.count ?? 0,
        rsvps: rs.error ? null : rs.data?.length ?? 0,
        messages: ms.error ? null : ms.data?.length ?? 0,
      });

      setRsvps(rs.error ? [] : (rs.data as RsvpRow[]) ?? []);
      setMessages(ms.error ? [] : (ms.data as MessageRow[]) ?? []);
    } catch {
      setDataError("Could not query Supabase right now.");
    } finally {
      setLoadingData(false);
    }
  }, [supabase, session?.user]);

  useEffect(() => {
    if (!supabase) {
      setBooting(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await loadRoleAndMfa(data.session);
      setBooting(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      loadRoleAndMfa(nextSession);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase, loadRoleAndMfa]);

  useEffect(() => {
    if (session && !mfaChallengeFactorId) {
      loadWorkspaceData();
    }
  }, [session, mfaChallengeFactorId, role, loadWorkspaceData]);

  async function handleAuthSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    setNotice(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setNotice({ ok: false, text: "Enter a valid email address." });
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          setNotice({ ok: false, text: error.message });
          return;
        }
        await loadRoleAndMfa(data.session);
        setPassword("");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/admin`,
        });
        if (error) {
          setNotice({ ok: false, text: error.message });
          return;
        }
        setNotice({
          ok: true,
          text: "If an admin account exists for that email, a reset link has been sent.",
        });
      }
    } catch {
      setNotice({ ok: false, text: "Network error — could not reach Supabase Auth." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMfaVerify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || !mfaChallengeFactorId) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: mfaChallengeFactorId,
        code: mfaCode.trim(),
      });
      if (error) {
        setNotice({ ok: false, text: error.message });
        return;
      }
      setMfaCode("");
      setMfaChallengeFactorId(null);
      await loadRoleAndMfa(session);
    } catch {
      setNotice({ ok: false, text: "Verification failed — try again." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEnrollTotp() {
    if (!supabase) return;
    setNotice(null);
    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "G5POT Owner Authenticator",
      });
      if (error) {
        setNotice({ ok: false, text: error.message });
        return;
      }
      setEnrollData({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
    } catch {
      setNotice({ ok: false, text: "Could not start 2FA enrollment." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmEnroll(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || !enrollData) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: enrollData.factorId,
        code: enrollCode.trim(),
      });
      if (error) {
        setNotice({ ok: false, text: error.message });
        return;
      }
      setEnrollData(null);
      setEnrollCode("");
      setNotice({ ok: true, text: "Two-factor authentication is now enabled." });
      await loadRoleAndMfa(session);
    } catch {
      setNotice({ ok: false, text: "Invalid 6-digit code." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUnenroll(factorId: string) {
    if (!supabase) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) {
        setNotice({ ok: false, text: error.message });
        return;
      }
      setNotice({ ok: true, text: "Authenticator factor removed." });
      await loadRoleAndMfa(session);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setNotice(null);
    setRole("unknown");
    setTab("overview");
  }

  const projectHost = process.env.NEXT_PUBLIC_SUPABASE_URL
    ? process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/^https?:\/\//, "")
    : null;

  const promoteSql = user
    ? `insert into public.profiles (id, role) values ('${user.id}', 'admin') on conflict (id) do update set role = 'admin';`
    : "";

  if (booting) {
    return (
      <div className="admin-auth-wrap">
        <div className="admin-auth-card glass" style={{ placeItems: "center", textAlign: "center", padding: "3.5rem 2rem" }}>
          <Loader2 size={24} className="spin-icon" color="#f2f0eb" />
          <p className="eyebrow" style={{ marginTop: "0.9rem" }}>
            Checking Studio Session
          </p>
        </div>
      </div>
    );
  }

  // Unauthenticated OR MFA AAL2 Challenge View
  if (!session || !user || mfaChallengeFactorId) {
    return (
      <div className="admin-auth-wrap">
        <div className="admin-auth-grid">
          {/* Left Editorial Identity Panel */}
          <div className="admin-auth-aside">
            <div>
              <BrandLogo className="brand-logo-admin" />
              <p className="eyebrow" style={{ marginTop: "1rem" }}>08 · Owner Access</p>
              <h1 className="admin-auth-title">
                Admin
                <span>Console</span>
              </h1>
              <p className="page-lead" style={{ marginTop: "1rem", fontSize: "0.96rem" }}>
                Owner-only sign in. Visitors, event guests, and merch shoppers do not need an account—only authorized G5POT LIVE administrators sign in here.
              </p>
            </div>

            <div className="admin-security-meta">
              <div className="admin-meta-line">
                <ShieldCheck size={15} />
                <span>Protected by Supabase Auth &amp; Row-Level Security</span>
              </div>
              <div className="admin-meta-line">
                <KeyRound size={15} />
                <span>Supports TOTP Two-Factor Verification (AAL2)</span>
              </div>
              <div className="admin-meta-line">
                <Radio size={15} />
                <span>
                  {projectHost ? `Connected · ${projectHost}` : "Supabase environment not configured"}
                </span>
              </div>
            </div>

            <Link href="/" className="section-link" style={{ width: "fit-content" }}>
              <ArrowLeft size={13} /> Back to Station
            </Link>
          </div>

          {/* Right Glass Authentication Card */}
          <motion.div
            className="admin-auth-card glass-strong"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            {mfaChallengeFactorId ? (
              <form onSubmit={handleMfaVerify} style={{ display: "grid", gap: "1.1rem" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
                    <Lock size={15} color="#e53935" />
                    <span className="eyebrow">Two-Factor Challenge</span>
                  </div>
                  <h2 style={{ fontSize: "2rem", color: "var(--white)" }}>Enter 6-Digit Code</h2>
                  <p style={{ color: "var(--grey)", fontSize: "0.88rem", marginTop: "0.35rem" }}>
                    Open your authenticator app to complete owner verification.
                  </p>
                </div>

                {notice && (
                  <div className={`notice ${notice.ok ? "notice-ok" : "notice-error"}`} role="alert" style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                    {notice.ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                    <span>{notice.text}</span>
                  </div>
                )}

                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor="mfa-code">Verification Code</label>
                  <input
                    id="mfa-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="000000"
                    className="mono"
                    style={{ fontSize: "1.35rem", letterSpacing: "0.35em", textAlign: "center" }}
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={submitting || mfaCode.length < 6}>
                  {submitting ? <Loader2 size={15} className="spin-icon" /> : <ShieldCheck size={15} />}
                  Verify &amp; Enter Console
                </button>

                <button
                  type="button"
                  className="btn btn-glass btn-sm"
                  onClick={handleSignOut}
                >
                  Cancel &amp; Sign Out
                </button>
              </form>
            ) : (
              <>
                {/* Liquid Glass Mode Switcher — Owner Only (No Public Signup) */}
                <div className="admin-mode-tabs" role="tablist" aria-label="Authentication mode">
                  {(
                    [
                      { id: "signin", label: "Owner Sign In" },
                      { id: "reset", label: "Reset Password" },
                    ] as const
                  ).map((item) => {
                    const active = mode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`admin-mode-tab ${active ? "active" : ""}`}
                        onClick={() => {
                          setMode(item.id);
                          setNotice(null);
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="admin-auth-liquid"
                            className="admin-mode-liquid"
                            transition={{
                              type: "spring",
                              stiffness: 300,
                              damping: 24,
                              mass: 0.72,
                            }}
                          />
                        )}
                        <span style={{ position: "relative", zIndex: 1 }}>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.form
                    key={mode}
                    onSubmit={handleAuthSubmit}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    style={{ display: "grid", gap: "1rem", marginTop: "1.4rem" }}
                  >
                    <div>
                      <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>
                        {mode === "signin" ? "Admin Sign In" : "Reset Password"}
                      </h2>
                      <p style={{ color: "var(--grey)", fontSize: "0.86rem", marginTop: "0.25rem" }}>
                        {mode === "signin"
                          ? "Enter the admin email and password configured in Supabase Authentication."
                          : "We'll email a secure link to reset your admin password."}
                      </p>
                    </div>

                    {!supabase && (
                      <div className="notice notice-error" role="alert">
                        Supabase environment variables are missing. Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
                      </div>
                    )}

                    {notice && (
                      <div
                        className={`notice ${notice.ok ? "notice-ok" : "notice-error"}`}
                        role="status"
                        style={{ display: "flex", alignItems: "flex-start", gap: "0.55rem" }}
                      >
                        {notice.ok ? (
                          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                        ) : (
                          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                        )}
                        <span>{notice.text}</span>
                      </div>
                    )}

                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="admin-email">Admin Email</label>
                      <div className="input-icon-wrap">
                        <Mail size={15} className="input-lead-icon" />
                        <input
                          id="admin-email"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="admin@g5potlive.com"
                          style={{ paddingLeft: "2.5rem" }}
                        />
                      </div>
                    </div>

                    {mode === "signin" && (
                      <div className="field" style={{ marginBottom: 0 }}>
                        <label htmlFor="admin-password">Password</label>
                        <div className="input-icon-wrap">
                          <Lock size={15} className="input-lead-icon" />
                          <input
                            id="admin-password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            style={{ paddingLeft: "2.5rem", paddingRight: "2.7rem" }}
                          />
                          <button
                            type="button"
                            className="input-trail-btn"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                          >
                            {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="btn btn-primary"
                      style={{ width: "100%", marginTop: "0.35rem" }}
                      disabled={submitting || !supabase}
                    >
                      {submitting && <Loader2 size={15} className="spin-icon" />}
                      {mode === "signin" ? "Sign In to Admin" : "Send Reset Link"}
                    </button>

                    <p
                      className="mono"
                      style={{
                        fontSize: "0.66rem",
                        color: "var(--grey)",
                        textAlign: "center",
                        lineHeight: 1.5,
                        marginTop: "0.25rem",
                      }}
                    >
                      No public registration. Add admins in Supabase Auth &rarr; Users, then set <code>profiles.role = &apos;admin&apos;</code>.
                    </p>
                  </motion.form>
                </AnimatePresence>
              </>
            )}
          </motion.div>
        </div>
      </div>
    );
  }

  // Authenticated Admin Workspace Shell
  const initials = (user.email ?? "G").slice(0, 1).toUpperCase();
  const isVerified = Boolean(user.email_confirmed_at);
  const verifiedFactors = factors.filter((f) => f.status === "verified");

  const tabs: { id: AdminTab; label: string; Icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: "Overview", Icon: LayoutDashboard },
    { id: "rsvps", label: "RSVPs", Icon: Ticket },
    { id: "messages", label: "Inbox", Icon: MessageSquare },
    { id: "security", label: "Security & 2FA", Icon: ShieldCheck },
    { id: "roadmap", label: "Roadmap", Icon: Tv },
  ];

  return (
    <>
      <header className="page-header" style={{ marginBottom: "1.75rem" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: "1.25rem",
          }}
        >
          <div>
            <p className="eyebrow">08 · Owner Console</p>
            <h1 style={{ marginTop: "0.35rem" }}>Admin</h1>
          </div>

          <div className="admin-user-bar glass">
            <div className="admin-avatar">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <p
                style={{
                  color: "var(--white)",
                  fontSize: "0.86rem",
                  fontWeight: 600,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  maxWidth: 220,
                }}
              >
                {user.email}
              </p>
              <p className="mono" style={{ fontSize: "0.65rem", color: "var(--grey)", textTransform: "uppercase", letterSpacing: "0.12em" }}>
                {role === "admin" ? "Role: Admin" : role === "fan" ? "Role: Fan (Read-Only)" : "Role: Pending Schema"} ·{" "}
                {isVerified ? "Verified" : "Unverified"}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-glass btn-sm"
              onClick={handleSignOut}
              style={{ marginLeft: "0.25rem" }}
            >
              <LogOut size={13} />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Honest Role Gate Notice if user isn't promoted to admin yet */}
      {role !== "admin" && (
        <div
          className="notice"
          style={{
            marginBottom: "1.75rem",
            display: "grid",
            gap: "0.75rem",
            borderColor: "rgba(229, 57, 53, 0.35)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--white)" }}>
            <Lock size={15} color="#e53935" />
            <strong>Admin role required for write access</strong>
          </div>
          <p>
            Your account is authenticated, but <code>public.profiles.role</code> is not set to <code>&apos;admin&apos;</code> yet. Run this SQL once in your Supabase SQL Editor (after migrating <code>supabase/schema.sql</code>):
          </p>
          <div className="sql-snippet">
            <code>{promoteSql}</code>
            <button
              type="button"
              className="btn btn-glass btn-sm"
              onClick={() => {
                navigator.clipboard?.writeText(promoteSql);
                setCopiedSql(true);
                setTimeout(() => setCopiedSql(false), 1800);
              }}
            >
              {copiedSql ? <Check size={13} /> : <Copy size={13} />}
              {copiedSql ? "Copied" : "Copy SQL"}
            </button>
          </div>
        </div>
      )}

      {dataError && (
        <div className="notice notice-error" style={{ marginBottom: "1.5rem", display: "flex", gap: "0.55rem", alignItems: "flex-start" }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{dataError}</span>
        </div>
      )}

      {notice && (
        <div className={`notice ${notice.ok ? "notice-ok" : "notice-error"}`} style={{ marginBottom: "1.5rem", display: "flex", gap: "0.55rem", alignItems: "center" }}>
          {notice.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Liquid Glass Workspace Tabs */}
      <div className="admin-workspace-nav">
        <div className="admin-mode-tabs" style={{ width: "fit-content", maxWidth: "100%", overflowX: "auto" }}>
          {tabs.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                className={`admin-mode-tab ${active ? "active" : ""}`}
                onClick={() => setTab(id)}
              >
                {active && (
                  <motion.span
                    layoutId="admin-ws-liquid"
                    className="admin-mode-liquid"
                    transition={{ type: "spring", stiffness: 300, damping: 24, mass: 0.72 }}
                  />
                )}
                <span style={{ position: "relative", zIndex: 1, display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                  <Icon size={13} />
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn-glass btn-sm"
          onClick={loadWorkspaceData}
          disabled={loadingData}
        >
          <RefreshCw size={13} className={loadingData ? "spin-icon" : undefined} />
          Refresh
        </button>
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
          style={{ marginTop: "1.75rem" }}
        >
          {tab === "overview" && (
            <div style={{ display: "grid", gap: "1.5rem" }}>
              <div className="admin-stat-grid">
                {[
                  { label: "Episodes (DB)", value: counts.episodes, Icon: Tv },
                  { label: "Events (DB)", value: counts.events, Icon: Ticket },
                  { label: "Products (DB)", value: counts.products, Icon: ShoppingBag },
                  { label: "RSVPs (Admin)", value: counts.rsvps, Icon: Radio },
                  { label: "Inbox (Admin)", value: counts.messages, Icon: MessageSquare },
                ].map(({ label, value, Icon }) => (
                  <div key={label} className="admin-stat-card glass">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span className="eyebrow">{label}</span>
                      <Icon size={15} color="#929292" />
                    </div>
                    <p className="admin-stat-val mono">{value === null ? "—" : value}</p>
                  </div>
                ))}
              </div>

              <div className="glass" style={{ padding: "1.6rem", borderRadius: "var(--r-lg)", display: "grid", gap: "0.65rem" }}>
                <p className="eyebrow">System Connection</p>
                <p style={{ color: "var(--white)", fontWeight: 600 }}>
                  {projectHost ?? "Unconfigured"}
                </p>
                <p style={{ color: "var(--grey)", fontSize: "0.88rem" }}>
                  Supabase Auth session active · 2FA factors enrolled: {verifiedFactors.length}. Next modules to wire after SQL migration: Episode CRUD, Event CRUD, Product Manager, and Live Stream controls.
                </p>
              </div>
            </div>
          )}

          {tab === "rsvps" && (
            <div className="guide-panel glass">
              <div className="guide-header" style={{ gridTemplateColumns: "1fr 1.2fr 0.8fr" }}>
                <span>Guest</span>
                <span>Email</span>
                <span style={{ textAlign: "right" }}>Event</span>
              </div>
              {rsvps.length === 0 ? (
                <div style={{ padding: "2rem 1.5rem", color: "var(--grey)", textAlign: "center", fontSize: "0.9rem" }}>
                  {role === "admin"
                    ? "No RSVPs recorded yet."
                    : "Admin role is required to read private RSVP records."}
                </div>
              ) : (
                rsvps.map((r) => (
                  <div key={r.id} className="guide-row" style={{ gridTemplateColumns: "1fr 1.2fr 0.8fr" }}>
                    <span style={{ color: "var(--white)", fontWeight: 600 }}>{r.name}</span>
                    <span className="mono" style={{ fontSize: "0.78rem", color: "var(--grey)" }}>{r.email}</span>
                    <span className="guide-status">{r.event_id}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "messages" && (
            <div style={{ display: "grid", gap: "1rem" }}>
              {messages.length === 0 ? (
                <div className="glass" style={{ padding: "2rem 1.5rem", borderRadius: "var(--r-lg)", color: "var(--grey)", textAlign: "center", fontSize: "0.9rem" }}>
                  {role === "admin"
                    ? "No booking or sponsorship messages yet."
                    : "Admin role is required to read private inbox messages."}
                </div>
              ) : (
                messages.map((m) => (
                  <article key={m.id} className="glass" style={{ padding: "1.4rem", borderRadius: "var(--r-lg)", display: "grid", gap: "0.55rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                      <span style={{ color: "var(--white)", fontWeight: 700 }}>{m.name}</span>
                      <span className="eyebrow">{m.type} · {new Date(m.created_at).toLocaleDateString()}</span>
                    </div>
                    <p className="mono" style={{ fontSize: "0.76rem", color: "var(--grey)" }}>{m.email}</p>
                    <p style={{ color: "#cfccc5", fontSize: "0.92rem", lineHeight: 1.6 }}>{m.message}</p>
                  </article>
                ))
              )}
            </div>
          )}

          {tab === "security" && (
            <div style={{ display: "grid", gap: "1.5rem" }}>
              <section className="glass" style={{ padding: "1.6rem", borderRadius: "var(--r-lg)", display: "grid", gap: "1rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                  <div>
                    <p className="eyebrow">Two-Factor Authentication (TOTP)</p>
                    <h2 style={{ fontSize: "1.8rem", color: "var(--white)", marginTop: "0.2rem" }}>
                      Owner Authenticator
                    </h2>
                  </div>
                  {!enrollData && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleEnrollTotp} disabled={submitting}>
                      <KeyRound size={13} />
                      Add Authenticator
                    </button>
                  )}
                </div>

                {verifiedFactors.length > 0 && (
                  <div style={{ display: "grid", gap: "0.6rem" }}>
                    {verifiedFactors.map((f) => (
                      <div key={f.id} className="cart-item-row" style={{ borderColor: "var(--line)" }}>
                        <div>
                          <p style={{ color: "var(--white)", fontWeight: 600 }}>{f.friendly_name || "Authenticator App"}</p>
                          <p className="mono" style={{ fontSize: "0.68rem", color: "var(--grey)", textTransform: "uppercase" }}>
                            Verified TOTP Factor
                          </p>
                        </div>
                        <button
                          type="button"
                          className="btn btn-glass btn-sm"
                          onClick={() => handleUnenroll(f.id)}
                          disabled={submitting}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {enrollData && (
                  <form onSubmit={handleConfirmEnroll} style={{ display: "grid", gap: "1rem", paddingTop: "0.75rem", borderTop: "1px solid var(--line)" }}>
                    <p style={{ color: "#c9c6bf", fontSize: "0.9rem" }}>
                      Scan this QR code with Google Authenticator, 1Password, or Authy, then enter the 6-digit code to activate 2FA.
                    </p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem", alignItems: "center" }}>
                      <img
                        src={enrollData.qrCode}
                        alt="TOTP QR Code"
                        style={{ width: 168, height: 168, borderRadius: 12, background: "#fff", padding: 8 }}
                      />
                      <div style={{ display: "grid", gap: "0.75rem", flex: "1 1 240px" }}>
                        <div className="sql-snippet">
                          <code style={{ wordBreak: "break-all" }}>{enrollData.secret}</code>
                          <button
                            type="button"
                            className="btn btn-glass btn-sm"
                            onClick={() => {
                              navigator.clipboard?.writeText(enrollData.secret);
                              setCopiedSecret(true);
                              setTimeout(() => setCopiedSecret(false), 1800);
                            }}
                          >
                            {copiedSecret ? <Check size={13} /> : <Copy size={13} />}
                            {copiedSecret ? "Copied" : "Copy"}
                          </button>
                        </div>
                        <div className="field" style={{ marginBottom: 0 }}>
                          <label htmlFor="enroll-code">6-Digit Code</label>
                          <input
                            id="enroll-code"
                            inputMode="numeric"
                            maxLength={6}
                            required
                            value={enrollCode}
                            onChange={(e) => setEnrollCode(e.target.value.replace(/\D/g, ""))}
                            placeholder="000000"
                            className="mono"
                          />
                        </div>
                        <div style={{ display: "flex", gap: "0.6rem" }}>
                          <button type="submit" className="btn btn-primary btn-sm" disabled={submitting || enrollCode.length < 6}>
                            Confirm 2FA
                          </button>
                          <button type="button" className="btn btn-glass btn-sm" onClick={() => setEnrollData(null)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                )}
              </section>

              <div className="guide-panel glass">
                <div className="guide-header" style={{ gridTemplateColumns: "0.45fr 1.55fr" }}>
                  <span>Status</span>
                  <span>Security Scope</span>
                </div>
                <div className="guide-row" style={{ gridTemplateColumns: "0.45fr 1.55fr" }}>
                  <span className="guide-day" style={{ color: "var(--white)" }}>Passed</span>
                  <span style={{ color: "#c9c6bf", fontSize: "0.9rem" }}>
                    Supabase Auth + TOTP 2FA UX, RLS schema, server validation, rate limits, chat moderation, security headers, no card storage
                  </span>
                </div>
                <div className="guide-row" style={{ gridTemplateColumns: "0.45fr 1.55fr" }}>
                  <span className="guide-day">Not yet built</span>
                  <span style={{ color: "#c9c6bf", fontSize: "0.9rem" }}>
                    Aggregator payments/webhooks, signed streaming, audit-log writes on mutations
                  </span>
                </div>
                <div className="guide-row" style={{ gridTemplateColumns: "0.45fr 1.55fr" }}>
                  <span className="guide-day">Untested</span>
                  <span style={{ color: "#c9c6bf", fontSize: "0.9rem" }}>
                    Payment callbacks, signed-link leakage, ASVS L2 pen test, low-end Android 60fps
                  </span>
                </div>
              </div>
            </div>
          )}

          {tab === "roadmap" && (
            <div className="glass" style={{ padding: "1.6rem", borderRadius: "var(--r-lg)", color: "#c9c6bf", fontSize: "0.94rem", lineHeight: 1.75 }}>
              <p>
                Phase 1: Core broadcast platform, YouTube inline archive &amp; Admin Auth · Phase 2: Shop + aggregator payments (M-Pesa + card, no direct Daraja) · Phase 3: Exclusive content + signed streaming + live radio stream. See <code>docs/ROADMAP.md</code>.
              </p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </>
  );
}
