"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  Lock,
  User as UserIcon,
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
  ShoppingBag,
  Tv,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  ExternalLink,
  Users,
  Download,
  Search,
  X,
} from "lucide-react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseBrowser } from "@/lib/supabase";
import { resolveAdminIdentity } from "@/lib/admin-identity";
import type { Episode } from "@/lib/types";

type AuthMode = "signin" | "reset";
type AdminTab =
  | "overview"
  | "episodes"
  | "events"
  | "products"
  | "rsvps"
  | "messages"
  | "admins"
  | "security";

interface DbEpisode {
  id: string;
  title: string;
  published_at: string | null;
  created_at: string;
}

interface DbEvent {
  id: string;
  title: string;
  starts_at: string | null;
  venue: string | null;
  status: "upcoming" | "past";
  created_at: string;
}

interface DbProduct {
  id: string;
  name: string;
  price_kes: number;
  sizes: string[];
  active: boolean;
  created_at: string;
}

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

interface AdminUserRow {
  id: string;
  email: string;
  username: string;
  isAlias: boolean;
  createdAt: string;
  lastSignInAt: string | null;
  isSelf: boolean;
}

interface MfaFactor {
  id: string;
  friendly_name?: string;
  factor_type: string;
  status: string;
}

function extractYouTubeId(input: string): string {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const match =
    trimmed.match(/[?&]v=([A-Za-z0-9_-]{11})/) ??
    trimmed.match(/youtu\.be\/([A-Za-z0-9_-]{11})/) ??
    trimmed.match(/youtube\.com\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/);
  return match?.[1] ?? trimmed;
}

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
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
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Workspace state
  const [tab, setTab] = useState<AdminTab>("overview");
  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Live data collections
  const [ytEpisodes, setYtEpisodes] = useState<Episode[]>([]);
  const [episodes, setEpisodes] = useState<DbEpisode[]>([]);
  const [events, setEvents] = useState<DbEvent[]>([]);
  const [products, setProducts] = useState<DbProduct[]>([]);
  const [rsvps, setRsvps] = useState<RsvpRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);

  // Admin accounts tab state
  const [admins, setAdmins] = useState<AdminUserRow[]>([]);
  const [adminApiReady, setAdminApiReady] = useState<boolean | null>(null);
  const [adminApiError, setAdminApiError] = useState<string | null>(null);
  const [newAdminUsername, setNewAdminUsername] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [showNewAdminPw, setShowNewAdminPw] = useState(false);

  // Filters
  const [rsvpQuery, setRsvpQuery] = useState("");
  const [msgFilter, setMsgFilter] = useState<string>("All");

  // Episode form
  const [editingEpisodeId, setEditingEpisodeId] = useState<string | null>(null);
  const [epVideoInput, setEpVideoInput] = useState("");
  const [epTitle, setEpTitle] = useState("");
  const [epPublished, setEpPublished] = useState("");
  const [showEpForm, setShowEpForm] = useState(false);

  // Event form
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [evTitle, setEvTitle] = useState("");
  const [evStartsAt, setEvStartsAt] = useState("");
  const [evVenue, setEvVenue] = useState("");
  const [evStatus, setEvStatus] = useState<"upcoming" | "past">("upcoming");
  const [showEvForm, setShowEvForm] = useState(false);

  // Product form
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prName, setPrName] = useState("");
  const [prPrice, setPrPrice] = useState("");
  const [prSizes, setPrSizes] = useState("S, M, L, XL");
  const [prActive, setPrActive] = useState(true);
  const [showPrForm, setShowPrForm] = useState(false);

  // MFA Enrollment state
  const [factors, setFactors] = useState<MfaFactor[]>([]);
  const [enrollData, setEnrollData] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [enrollCode, setEnrollCode] = useState("");
  const [copiedSecret, setCopiedSecret] = useState(false);

  const loadRoleAndMfa = useCallback(
    async (activeSession: Session | null) => {
      if (!supabase || !activeSession?.user) {
        setRole("unknown");
        setMfaChallengeFactorId(null);
        setFactors([]);
        return;
      }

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
    [supabase],
  );

  const loadAdmins = useCallback(async (accessToken: string) => {
    try {
      const res = await fetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.code === "MISSING_SERVICE_KEY") {
          setAdminApiReady(false);
          setAdminApiError(json.error);
        } else {
          setAdminApiReady(true);
          setAdminApiError(json.error || "Could not load admins.");
        }
        setAdmins([]);
        return;
      }
      setAdminApiReady(true);
      setAdminApiError(null);
      setAdmins(json.admins ?? []);
    } catch {
      setAdminApiError("Network error while loading admin accounts.");
    }
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    if (!supabase || !session?.user) return;
    setLoadingData(true);
    try {
      const [epRes, evRes, prRes, rsRes, msRes, ytRes] = await Promise.all([
        supabase.from("episodes").select("*").order("published_at", { ascending: false, nullsFirst: false }),
        supabase.from("events").select("*").order("starts_at", { ascending: false, nullsFirst: false }),
        supabase.from("products").select("*").order("created_at", { ascending: false }),
        supabase.from("rsvps").select("*").order("created_at", { ascending: false }).limit(200),
        supabase.from("messages").select("*").order("created_at", { ascending: false }).limit(200),
        fetch("/api/episodes").then((r) => (r.ok ? r.json() : { episodes: [] })).catch(() => ({ episodes: [] })),
      ]);

      setEpisodes(epRes.error ? [] : ((epRes.data as DbEpisode[]) ?? []));
      setEvents(evRes.error ? [] : ((evRes.data as DbEvent[]) ?? []));
      setProducts(prRes.error ? [] : ((prRes.data as DbProduct[]) ?? []));
      setRsvps(rsRes.error ? [] : ((rsRes.data as RsvpRow[]) ?? []));
      setMessages(msRes.error ? [] : ((msRes.data as MessageRow[]) ?? []));
      setYtEpisodes(Array.isArray(ytRes?.episodes) ? ytRes.episodes.filter((e: Episode) => !e.placeholder) : []);

      if (role === "admin" && session.access_token) {
        await loadAdmins(session.access_token);
      }
    } finally {
      setLoadingData(false);
    }
  }, [supabase, session, role, loadAdmins]);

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

  // Helper toast clear
  function flash(ok: boolean, text: string) {
    setNotice({ ok, text });
  }

  // Auth handlers
  async function handleAuthSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    setNotice(null);

    const identity = resolveAdminIdentity(identifier);
    if (!identity) {
      flash(false, "Enter a valid admin username or email address.");
      return;
    }

    if (mode === "reset" && identity.isUsernameAlias) {
      flash(false, "Password reset emails only work for accounts created with a real email address.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: identity.email,
          password,
        });
        if (error) {
          flash(false, "Invalid username/email or password.");
          return;
        }
        await loadRoleAndMfa(data.session);
        setPassword("");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(identity.email, {
          redirectTo: `${window.location.origin}/admin`,
        });
        if (error) {
          flash(false, error.message);
          return;
        }
        flash(true, "If an admin account exists for that email, a reset link has been sent.");
      }
    } catch {
      flash(false, "Network error — could not reach authentication service.");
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
        flash(false, error.message);
        return;
      }
      setMfaCode("");
      setMfaChallengeFactorId(null);
      await loadRoleAndMfa(session);
    } catch {
      flash(false, "Verification failed — try again.");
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
        flash(false, error.message);
        return;
      }
      setEnrollData({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
    } catch {
      flash(false, "Could not start 2FA enrollment.");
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
        flash(false, error.message);
        return;
      }
      setEnrollData(null);
      setEnrollCode("");
      flash(true, "Two-factor authentication is now enabled.");
      await loadRoleAndMfa(session);
    } catch {
      flash(false, "Invalid 6-digit code.");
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
        flash(false, error.message);
        return;
      }
      flash(true, "Authenticator factor removed.");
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

  // ===================== EPISODES CRUD =====================
  function resetEpisodeForm() {
    setEditingEpisodeId(null);
    setEpVideoInput("");
    setEpTitle("");
    setEpPublished("");
    setShowEpForm(false);
  }

  function startEditEpisode(ep: DbEpisode) {
    setEditingEpisodeId(ep.id);
    setEpVideoInput(ep.id);
    setEpTitle(ep.title);
    setEpPublished(toDatetimeLocal(ep.published_at));
    setShowEpForm(true);
    setTab("episodes");
  }

  async function handleSaveEpisode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    const id = extractYouTubeId(epVideoInput);
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) {
      flash(false, "Enter a valid YouTube video URL or video ID.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        id,
        title: epTitle.trim(),
        published_at: epPublished ? new Date(epPublished).toISOString() : null,
      };
      const { error } = await supabase.from("episodes").upsert(payload, { onConflict: "id" });
      if (error) {
        flash(false, error.message);
        return;
      }
      flash(true, editingEpisodeId ? "Episode updated." : "Episode saved.");
      resetEpisodeForm();
      await loadWorkspaceData();
    } finally {
      setSaving(false);
    }
  }

  async function handleImportYtEpisode(ep: Episode) {
    if (!supabase) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("episodes").upsert(
        {
          id: ep.id,
          title: ep.title,
          published_at: ep.publishedAt || null,
        },
        { onConflict: "id" },
      );
      if (error) {
        flash(false, error.message);
        return;
      }
      flash(true, `Saved "${ep.title}" to Episodes.`);
      await loadWorkspaceData();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteEpisode(id: string) {
    if (!supabase) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("episodes").delete().eq("id", id);
      if (error) {
        flash(false, error.message);
        return;
      }
      setConfirmDeleteId(null);
      flash(true, "Episode deleted.");
      await loadWorkspaceData();
    } finally {
      setSaving(false);
    }
  }

  // ===================== EVENTS CRUD =====================
  function resetEventForm() {
    setEditingEventId(null);
    setEvTitle("");
    setEvStartsAt("");
    setEvVenue("");
    setEvStatus("upcoming");
    setShowEvForm(false);
  }

  function startEditEvent(ev: DbEvent) {
    setEditingEventId(ev.id);
    setEvTitle(ev.title);
    setEvStartsAt(toDatetimeLocal(ev.starts_at));
    setEvVenue(ev.venue ?? "");
    setEvStatus(ev.status);
    setShowEvForm(true);
    setTab("events");
  }

  async function handleSaveEvent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    try {
      const payload = {
        title: evTitle.trim(),
        starts_at: evStartsAt ? new Date(evStartsAt).toISOString() : null,
        venue: evVenue.trim() || null,
        status: evStatus,
      };
      const { error } = editingEventId
        ? await supabase.from("events").update(payload).eq("id", editingEventId)
        : await supabase.from("events").insert(payload);

      if (error) {
        flash(false, error.message);
        return;
      }
      flash(true, editingEventId ? "Event updated." : "Event created.");
      resetEventForm();
      await loadWorkspaceData();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleEventStatus(ev: DbEvent) {
    if (!supabase) return;
    const nextStatus = ev.status === "upcoming" ? "past" : "upcoming";
    const { error } = await supabase.from("events").update({ status: nextStatus }).eq("id", ev.id);
    if (error) {
      flash(false, error.message);
      return;
    }
    await loadWorkspaceData();
  }

  async function handleDeleteEvent(id: string) {
    if (!supabase) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("events").delete().eq("id", id);
      if (error) {
        flash(false, error.message);
        return;
      }
      setConfirmDeleteId(null);
      flash(true, "Event deleted.");
      await loadWorkspaceData();
    } finally {
      setSaving(false);
    }
  }

  // ===================== PRODUCTS CRUD =====================
  function resetProductForm() {
    setEditingProductId(null);
    setPrName("");
    setPrPrice("");
    setPrSizes("S, M, L, XL");
    setPrActive(true);
    setShowPrForm(false);
  }

  function startEditProduct(p: DbProduct) {
    setEditingProductId(p.id);
    setPrName(p.name);
    setPrPrice(String(p.price_kes));
    setPrSizes(p.sizes.join(", "));
    setPrActive(p.active);
    setShowPrForm(true);
    setTab("products");
  }

  async function handleSaveProduct(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    const priceNum = Number(prPrice);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      flash(false, "Enter a valid price in KES.");
      return;
    }
    setSaving(true);
    try {
      const sizesArr = prSizes
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const payload = {
        name: prName.trim(),
        price_kes: Math.round(priceNum),
        sizes: sizesArr,
        active: prActive,
      };
      const { error } = editingProductId
        ? await supabase.from("products").update(payload).eq("id", editingProductId)
        : await supabase.from("products").insert(payload);

      if (error) {
        flash(false, error.message);
        return;
      }
      flash(true, editingProductId ? "Product updated." : "Product created.");
      resetProductForm();
      await loadWorkspaceData();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleProductActive(p: DbProduct) {
    if (!supabase) return;
    const { error } = await supabase.from("products").update({ active: !p.active }).eq("id", p.id);
    if (error) {
      flash(false, error.message);
      return;
    }
    await loadWorkspaceData();
  }

  async function handleDeleteProduct(id: string) {
    if (!supabase) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) {
        flash(false, error.message);
        return;
      }
      setConfirmDeleteId(null);
      flash(true, "Product deleted.");
      await loadWorkspaceData();
    } finally {
      setSaving(false);
    }
  }

  // ===================== RSVPS & MESSAGES DELETE =====================
  async function handleDeleteRsvp(id: string) {
    if (!supabase) return;
    const { error } = await supabase.from("rsvps").delete().eq("id", id);
    if (error) {
      flash(false, "Could not delete RSVP. Re-run the latest supabase/schema.sql to enable deletes.");
      return;
    }
    setConfirmDeleteId(null);
    flash(true, "RSVP removed.");
    await loadWorkspaceData();
  }

  async function handleDeleteMessage(id: string) {
    if (!supabase) return;
    const { error } = await supabase.from("messages").delete().eq("id", id);
    if (error) {
      flash(false, "Could not delete message. Re-run the latest supabase/schema.sql to enable deletes.");
      return;
    }
    setConfirmDeleteId(null);
    flash(true, "Message deleted.");
    await loadWorkspaceData();
  }

  // ===================== ADMIN TEAM CRUD =====================
  async function handleCreateAdmin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session?.access_token) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          username: newAdminUsername.trim(),
          password: newAdminPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        flash(false, json.error || "Could not create admin account.");
        return;
      }
      setNewAdminUsername("");
      setNewAdminPassword("");
      flash(true, `Admin account "${json.admin.username}" created and ready to sign in.`);
      await loadAdmins(session.access_token);
    } catch {
      flash(false, "Network error while creating admin.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAdmin(targetId: string) {
    if (!session?.access_token) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users?id=${encodeURIComponent(targetId)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        flash(false, json.error || "Could not remove admin.");
        return;
      }
      setConfirmDeleteId(null);
      flash(true, "Admin account removed.");
      await loadAdmins(session.access_token);
    } finally {
      setSaving(false);
    }
  }

  if (booting) {
    return (
      <div className="admin-auth-wrap">
        <div className="admin-auth-card glass" style={{ placeItems: "center", textAlign: "center", padding: "3.5rem 2rem" }}>
          <Loader2 size={24} className="spin-icon" color="#f2f0eb" />
          <p className="eyebrow" style={{ marginTop: "0.9rem" }}>
            Loading Console
          </p>
        </div>
      </div>
    );
  }

  // ===================== AUTH / SIGN-IN GATE =====================
  if (!session || !user || mfaChallengeFactorId) {
    return (
      <div className="admin-auth-wrap">
        <div className="admin-auth-grid">
          <div className="admin-auth-aside">
            <div>
              <p className="eyebrow">08 · Studio Console</p>
              <h1 className="admin-auth-title">
                Admin
                <span>Console</span>
              </h1>
              <p className="page-lead" style={{ marginTop: "1rem", fontSize: "0.96rem" }}>
                Manage broadcasts, events, merch, RSVPs, inbox inquiries, and team admin accounts in one place.
              </p>
            </div>

            <div className="admin-security-meta">
              <div className="admin-meta-line">
                <ShieldCheck size={15} />
                <span>Private owner &amp; team access only</span>
              </div>
              <div className="admin-meta-line">
                <KeyRound size={15} />
                <span>Optional two-factor authenticator support</span>
              </div>
            </div>

            <Link href="/" className="section-link" style={{ width: "fit-content" }}>
              <ArrowLeft size={13} /> Back to Station
            </Link>
          </div>

          <motion.div
            className="admin-auth-card glass-strong"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            {mfaChallengeFactorId ? (
              <form onSubmit={handleMfaVerify} style={{ display: "grid", gap: "1.1rem" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
                    <Lock size={15} color="#e53935" />
                    <span className="eyebrow">Two-Factor Check</span>
                  </div>
                  <h2 style={{ fontSize: "2rem", color: "var(--white)" }}>Enter 6-Digit Code</h2>
                  <p style={{ color: "var(--grey)", fontSize: "0.88rem", marginTop: "0.35rem" }}>
                    Open your authenticator app to finish signing in.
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
                  Verify &amp; Enter
                </button>

                <button type="button" className="btn btn-glass btn-sm" onClick={handleSignOut}>
                  Cancel &amp; Sign Out
                </button>
              </form>
            ) : (
              <>
                <div className="admin-mode-tabs" role="tablist" aria-label="Authentication mode">
                  {(
                    [
                      { id: "signin", label: "Sign In" },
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
                            transition={{ type: "spring", stiffness: 300, damping: 24, mass: 0.72 }}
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
                    transition={{ duration: 0.18 }}
                    style={{ display: "grid", gap: "1rem", marginTop: "1.4rem" }}
                  >
                    <div>
                      <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>
                        {mode === "signin" ? "Welcome Back" : "Reset Password"}
                      </h2>
                      <p style={{ color: "var(--grey)", fontSize: "0.86rem", marginTop: "0.25rem" }}>
                        {mode === "signin"
                          ? "Sign in with your admin username or email address."
                          : "Enter your admin email to receive a reset link."}
                      </p>
                    </div>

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
                      <label htmlFor="admin-identifier">
                        {mode === "signin" ? "Username or Email" : "Admin Email"}
                      </label>
                      <div className="input-icon-wrap">
                        <UserIcon size={15} className="input-lead-icon" />
                        <input
                          id="admin-identifier"
                          type="text"
                          autoComplete="username"
                          required
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder={mode === "signin" ? "username or you@example.com" : "you@example.com"}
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
                      {mode === "signin" ? "Enter Console" : "Send Reset Link"}
                    </button>
                  </motion.form>
                </AnimatePresence>
              </>
            )}
          </motion.div>
        </div>
      </div>
    );
  }

  // ===================== AUTHENTICATED DASHBOARD =====================
  const displayHandle =
    (typeof user.user_metadata?.username === "string" && user.user_metadata.username) ||
    user.email ||
    "Admin";
  const initials = displayHandle.slice(0, 1).toUpperCase();
  const savedEpIds = new Set(episodes.map((e) => e.id));
  const unsavedYt = ytEpisodes.filter((e) => !savedEpIds.has(e.id));
  const verifiedFactors = factors.filter((f) => f.status === "verified");

  const filteredRsvps = rsvps.filter((r) => {
    const q = rsvpQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.name.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      r.event_id.toLowerCase().includes(q)
    );
  });

  const filteredMessages = messages.filter((m) =>
    msgFilter === "All" ? true : m.type === msgFilter,
  );

  const tabs: { id: AdminTab; label: string; Icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: "overview", label: "Overview", Icon: LayoutDashboard },
    { id: "episodes", label: "Episodes", Icon: Tv, badge: episodes.length || ytEpisodes.length },
    { id: "events", label: "Events", Icon: Ticket, badge: events.length },
    { id: "products", label: "Shop", Icon: ShoppingBag, badge: products.length },
    { id: "rsvps", label: "RSVPs", Icon: Ticket, badge: rsvps.length },
    { id: "messages", label: "Inbox", Icon: MessageSquare, badge: messages.length },
    { id: "admins", label: "Admins", Icon: Users, badge: admins.length || undefined },
    { id: "security", label: "Security", Icon: ShieldCheck },
  ];

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="eyebrow">08 · Studio Control</p>
          <h1 style={{ fontSize: "clamp(2.4rem, 5vw, 4rem)", color: "var(--white)", marginTop: "0.2rem" }}>
            Admin
          </h1>
        </div>

        <div className="admin-user-bar glass">
          <div className="admin-avatar">{initials}</div>
          <div style={{ minWidth: 0 }}>
            <p className="admin-user-name">{displayHandle}</p>
            <p className="mono admin-user-role">
              {role === "admin" ? "Administrator" : "Read-Only Member"}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-glass btn-sm"
            onClick={loadWorkspaceData}
            disabled={loadingData}
            title="Refresh live data"
          >
            <RefreshCw size={13} className={loadingData ? "spin-icon" : undefined} />
          </button>
          <button type="button" className="btn btn-glass btn-sm" onClick={handleSignOut}>
            <LogOut size={13} />
            Sign Out
          </button>
        </div>
      </header>

      {role !== "admin" && (
        <div className="notice notice-error" style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
          <Lock size={15} style={{ flexShrink: 0 }} />
          <span>
            This account does not have admin permissions yet. Ask an existing administrator to grant you access.
          </span>
        </div>
      )}

      {notice && (
        <div
          className={`notice ${notice.ok ? "notice-ok" : "notice-error"}`}
          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
            {notice.ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="admin-workspace-nav">
        <div className="admin-mode-tabs admin-tabs-scroll">
          {tabs.map(({ id, label, Icon, badge }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                className={`admin-mode-tab ${active ? "active" : ""}`}
                onClick={() => {
                  setTab(id);
                  setConfirmDeleteId(null);
                }}
              >
                {active && (
                  <motion.span
                    layoutId="admin-ws-liquid"
                    className="admin-mode-liquid"
                    transition={{ type: "spring", stiffness: 300, damping: 24, mass: 0.72 }}
                  />
                )}
                <span style={{ position: "relative", zIndex: 1, display: "inline-flex", alignItems: "center", gap: "0.38rem" }}>
                  <Icon size={13} />
                  {label}
                  {typeof badge === "number" && badge > 0 && (
                    <span className="admin-tab-count mono">{badge}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Workspace View */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
        >
          {/* ===================== OVERVIEW ===================== */}
          {tab === "overview" && (
            <div className="admin-section-stack">
              <div className="admin-stat-grid">
                {[
                  { label: "YouTube Live", value: ytEpisodes.length, target: "episodes" as AdminTab, Icon: Tv },
                  { label: "Saved Episodes", value: episodes.length, target: "episodes" as AdminTab, Icon: Tv },
                  { label: "Events", value: events.length, target: "events" as AdminTab, Icon: Ticket },
                  { label: "Shop Items", value: products.length, target: "products" as AdminTab, Icon: ShoppingBag },
                  { label: "RSVPs", value: rsvps.length, target: "rsvps" as AdminTab, Icon: Ticket },
                  { label: "Inbox", value: messages.length, target: "messages" as AdminTab, Icon: MessageSquare },
                ].map(({ label, value, target, Icon }) => (
                  <button
                    key={label}
                    type="button"
                    className="admin-stat-card glass admin-stat-btn"
                    onClick={() => setTab(target)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                      <span className="eyebrow">{label}</span>
                      <Icon size={15} color="#929292" />
                    </div>
                    <p className="admin-stat-val mono">{value}</p>
                  </button>
                ))}
              </div>

              {/* Quick Actions */}
              <div className="admin-quick-bar">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    resetEpisodeForm();
                    setShowEpForm(true);
                    setTab("episodes");
                  }}
                >
                  <Plus size={14} /> Add Episode
                </button>
                <button
                  type="button"
                  className="btn btn-glass btn-sm"
                  onClick={() => {
                    resetEventForm();
                    setShowEvForm(true);
                    setTab("events");
                  }}
                >
                  <Plus size={14} /> Add Event
                </button>
                <button
                  type="button"
                  className="btn btn-glass btn-sm"
                  onClick={() => {
                    resetProductForm();
                    setShowPrForm(true);
                    setTab("products");
                  }}
                >
                  <Plus size={14} /> Add Product
                </button>
                <button
                  type="button"
                  className="btn btn-glass btn-sm"
                  onClick={() => setTab("admins")}
                >
                  <Users size={14} /> Manage Admins
                </button>
              </div>

              {/* Live YouTube Uploads Snapshot */}
              <section className="glass admin-panel">
                <div className="admin-panel-head">
                  <div>
                    <p className="eyebrow">Live From @hhthepriest</p>
                    <h2 style={{ fontSize: "1.6rem", color: "var(--white)", marginTop: "0.2rem" }}>
                      Recent Broadcasts
                    </h2>
                  </div>
                  <button type="button" className="section-link" onClick={() => setTab("episodes")}>
                    Manage All
                  </button>
                </div>

                {ytEpisodes.length === 0 ? (
                  <p className="admin-empty">No live YouTube uploads loaded right now.</p>
                ) : (
                  <div className="admin-media-list">
                    {ytEpisodes.slice(0, 5).map((ep) => {
                      const isSaved = savedEpIds.has(ep.id);
                      return (
                        <div key={ep.id} className="admin-media-row">
                          <img
                            src={ep.thumbnail}
                            alt=""
                            className="admin-row-thumb"
                            referrerPolicy="no-referrer"
                          />
                          <div className="admin-row-main">
                            <p className="admin-row-title">{ep.title}</p>
                            <p className="mono admin-row-sub">
                              {ep.publishedAt ? new Date(ep.publishedAt).toLocaleDateString("en-KE") : "—"} · {isSaved ? "Saved in DB" : "YouTube Feed"}
                            </p>
                          </div>
                          <div className="admin-row-actions">
                            {!isSaved && role === "admin" && (
                              <button
                                type="button"
                                className="btn btn-glass btn-sm"
                                onClick={() => handleImportYtEpisode(ep)}
                                disabled={saving}
                              >
                                <Download size={12} /> Save
                              </button>
                            )}
                            <Link href={`/episodes/${ep.id}`} className="btn btn-glass btn-sm">
                              Watch
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== EPISODES ===================== */}
          {tab === "episodes" && (
            <div className="admin-section-stack">
              <div className="admin-panel-head">
                <div>
                  <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Episodes</h2>
                  <p className="admin-muted">
                    Save, edit, or delete episodes in your database, or import directly from your live YouTube channel.
                  </p>
                </div>
                {role === "admin" && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      if (showEpForm && !editingEpisodeId) {
                        resetEpisodeForm();
                      } else {
                        resetEpisodeForm();
                        setShowEpForm(true);
                      }
                    }}
                  >
                    <Plus size={14} /> {showEpForm && !editingEpisodeId ? "Close Form" : "Add Episode"}
                  </button>
                )}
              </div>

              {showEpForm && role === "admin" && (
                <form onSubmit={handleSaveEpisode} className="glass admin-form-card">
                  <h3 style={{ color: "var(--white)", fontSize: "1.3rem" }}>
                    {editingEpisodeId ? "Edit Episode" : "Add New Episode"}
                  </h3>
                  <div className="admin-form-grid">
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="ep-url">YouTube URL or Video ID</label>
                      <input
                        id="ep-url"
                        required
                        disabled={Boolean(editingEpisodeId)}
                        value={epVideoInput}
                        onChange={(e) => setEpVideoInput(e.target.value)}
                        placeholder="https://youtube.com/watch?v=... or ID"
                      />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="ep-title">Title</label>
                      <input
                        id="ep-title"
                        required
                        value={epTitle}
                        onChange={(e) => setEpTitle(e.target.value)}
                        placeholder="Episode title"
                      />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="ep-date">Publish Date (optional)</label>
                      <input
                        id="ep-date"
                        type="datetime-local"
                        value={epPublished}
                        onChange={(e) => setEpPublished(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="admin-form-actions">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                      {saving && <Loader2 size={13} className="spin-icon" />}
                      {editingEpisodeId ? "Save Changes" : "Save Episode"}
                    </button>
                    <button type="button" className="btn btn-glass btn-sm" onClick={resetEpisodeForm}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Saved Database Episodes */}
              <section className="glass admin-panel">
                <p className="eyebrow" style={{ marginBottom: "0.75rem" }}>
                  Saved In Database ({episodes.length})
                </p>
                {episodes.length === 0 ? (
                  <p className="admin-empty">
                    No episodes saved in the database yet. Import one from YouTube below or click Add Episode.
                  </p>
                ) : (
                  <div className="admin-media-list">
                    {episodes.map((ep) => (
                      <div key={ep.id} className="admin-media-row">
                        <img
                          src={`https://i.ytimg.com/vi/${ep.id}/hqdefault.jpg`}
                          alt=""
                          className="admin-row-thumb"
                          referrerPolicy="no-referrer"
                        />
                        <div className="admin-row-main">
                          <p className="admin-row-title">{ep.title}</p>
                          <p className="mono admin-row-sub">
                            {ep.id} · {ep.published_at ? new Date(ep.published_at).toLocaleDateString("en-KE") : "No date"}
                          </p>
                        </div>
                        <div className="admin-row-actions">
                          <Link href={`/episodes/${ep.id}`} className="btn btn-glass btn-sm">
                            <ExternalLink size={12} /> Watch
                          </Link>
                          {role === "admin" && (
                            <>
                              <button type="button" className="btn btn-glass btn-sm" onClick={() => startEditEpisode(ep)}>
                                <Pencil size={12} /> Edit
                              </button>
                              {confirmDeleteId === ep.id ? (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeleteEpisode(ep.id)}
                                  disabled={saving}
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-glass btn-sm"
                                  onClick={() => setConfirmDeleteId(ep.id)}
                                  aria-label={`Delete ${ep.title}`}
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Live YouTube Feed ready to import */}
              <section className="glass admin-panel">
                <p className="eyebrow" style={{ marginBottom: "0.75rem" }}>
                  Live From YouTube · Ready To Import ({unsavedYt.length})
                </p>
                {unsavedYt.length === 0 ? (
                  <p className="admin-empty">All current YouTube uploads are saved in your database.</p>
                ) : (
                  <div className="admin-media-list">
                    {unsavedYt.map((ep) => (
                      <div key={ep.id} className="admin-media-row">
                        <img
                          src={ep.thumbnail}
                          alt=""
                          className="admin-row-thumb"
                          referrerPolicy="no-referrer"
                        />
                        <div className="admin-row-main">
                          <p className="admin-row-title">{ep.title}</p>
                          <p className="mono admin-row-sub">
                            {ep.publishedAt ? new Date(ep.publishedAt).toLocaleDateString("en-KE") : "—"}
                          </p>
                        </div>
                        <div className="admin-row-actions">
                          <Link href={`/episodes/${ep.id}`} className="btn btn-glass btn-sm">
                            Watch
                          </Link>
                          {role === "admin" && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleImportYtEpisode(ep)}
                              disabled={saving}
                            >
                              <Download size={12} /> Save to DB
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== EVENTS ===================== */}
          {tab === "events" && (
            <div className="admin-section-stack">
              <div className="admin-panel-head">
                <div>
                  <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Events</h2>
                  <p className="admin-muted">Create, update, toggle upcoming/past status, or delete events.</p>
                </div>
                {role === "admin" && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      resetEventForm();
                      setShowEvForm((v) => !v);
                    }}
                  >
                    <Plus size={14} /> Add Event
                  </button>
                )}
              </div>

              {showEvForm && role === "admin" && (
                <form onSubmit={handleSaveEvent} className="glass admin-form-card">
                  <h3 style={{ color: "var(--white)", fontSize: "1.3rem" }}>
                    {editingEventId ? "Edit Event" : "New Event"}
                  </h3>
                  <div className="admin-form-grid">
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="ev-title">Event Title</label>
                      <input id="ev-title" required value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="Live Session Night" />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="ev-date">Date &amp; Time</label>
                      <input id="ev-date" type="datetime-local" value={evStartsAt} onChange={(e) => setEvStartsAt(e.target.value)} />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="ev-venue">Venue</label>
                      <input id="ev-venue" value={evVenue} onChange={(e) => setEvVenue(e.target.value)} placeholder="Nairobi" />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="ev-status">Status</label>
                      <select id="ev-status" value={evStatus} onChange={(e) => setEvStatus(e.target.value as "upcoming" | "past")}>
                        <option value="upcoming">Upcoming</option>
                        <option value="past">Past</option>
                      </select>
                    </div>
                  </div>
                  <div className="admin-form-actions">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                      {saving && <Loader2 size={13} className="spin-icon" />}
                      {editingEventId ? "Save Changes" : "Create Event"}
                    </button>
                    <button type="button" className="btn btn-glass btn-sm" onClick={resetEventForm}>Cancel</button>
                  </div>
                </form>
              )}

              <section className="glass admin-panel">
                {events.length === 0 ? (
                  <p className="admin-empty">No events added yet.</p>
                ) : (
                  <div className="admin-media-list">
                    {events.map((ev) => (
                      <div key={ev.id} className="admin-media-row">
                        <div className="admin-row-main">
                          <p className="admin-row-title">{ev.title}</p>
                          <p className="mono admin-row-sub">
                            {ev.starts_at ? new Date(ev.starts_at).toLocaleString("en-KE") : "Date TBA"} · {ev.venue || "Venue TBA"}
                          </p>
                        </div>
                        <div className="admin-row-actions">
                          {role === "admin" && (
                            <>
                              <button
                                type="button"
                                className={`btn btn-sm ${ev.status === "upcoming" ? "btn-primary" : "btn-glass"}`}
                                onClick={() => handleToggleEventStatus(ev)}
                              >
                                {ev.status}
                              </button>
                              <button type="button" className="btn btn-glass btn-sm" onClick={() => startEditEvent(ev)}>
                                <Pencil size={12} /> Edit
                              </button>
                              {confirmDeleteId === ev.id ? (
                                <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteEvent(ev.id)} disabled={saving}>
                                  Confirm
                                </button>
                              ) : (
                                <button type="button" className="btn btn-glass btn-sm" onClick={() => setConfirmDeleteId(ev.id)} aria-label={`Delete ${ev.title}`}>
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== SHOP / PRODUCTS ===================== */}
          {tab === "products" && (
            <div className="admin-section-stack">
              <div className="admin-panel-head">
                <div>
                  <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Shop Products</h2>
                  <p className="admin-muted">Manage merch catalog items, prices (KES), sizes, and active visibility.</p>
                </div>
                {role === "admin" && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      resetProductForm();
                      setShowPrForm((v) => !v);
                    }}
                  >
                    <Plus size={14} /> Add Product
                  </button>
                )}
              </div>

              {showPrForm && role === "admin" && (
                <form onSubmit={handleSaveProduct} className="glass admin-form-card">
                  <h3 style={{ color: "var(--white)", fontSize: "1.3rem" }}>
                    {editingProductId ? "Edit Product" : "New Product"}
                  </h3>
                  <div className="admin-form-grid">
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="pr-name">Product Name</label>
                      <input id="pr-name" required value={prName} onChange={(e) => setPrName(e.target.value)} placeholder="G5POT Heavyweight Tee" />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="pr-price">Price (KES)</label>
                      <input id="pr-price" type="number" min={0} required value={prPrice} onChange={(e) => setPrPrice(e.target.value)} placeholder="2500" />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="pr-sizes">Sizes (comma-separated)</label>
                      <input id="pr-sizes" value={prSizes} onChange={(e) => setPrSizes(e.target.value)} placeholder="S, M, L, XL" />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="pr-active">Visibility</label>
                      <select id="pr-active" value={prActive ? "active" : "hidden"} onChange={(e) => setPrActive(e.target.value === "active")}>
                        <option value="active">Active (Visible)</option>
                        <option value="hidden">Hidden (Draft)</option>
                      </select>
                    </div>
                  </div>
                  <div className="admin-form-actions">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                      {saving && <Loader2 size={13} className="spin-icon" />}
                      {editingProductId ? "Save Changes" : "Create Product"}
                    </button>
                    <button type="button" className="btn btn-glass btn-sm" onClick={resetProductForm}>Cancel</button>
                  </div>
                </form>
              )}

              <section className="glass admin-panel">
                {products.length === 0 ? (
                  <p className="admin-empty">No products added in the database yet.</p>
                ) : (
                  <div className="admin-media-list">
                    {products.map((p) => (
                      <div key={p.id} className="admin-media-row">
                        <div className="admin-row-main">
                          <p className="admin-row-title">{p.name}</p>
                          <p className="mono admin-row-sub">
                            KES {p.price_kes.toLocaleString()} · Sizes: {p.sizes.join(", ") || "One Size"}
                          </p>
                        </div>
                        <div className="admin-row-actions">
                          {role === "admin" && (
                            <>
                              <button
                                type="button"
                                className={`btn btn-sm ${p.active ? "btn-primary" : "btn-glass"}`}
                                onClick={() => handleToggleProductActive(p)}
                              >
                                {p.active ? "Active" : "Hidden"}
                              </button>
                              <button type="button" className="btn btn-glass btn-sm" onClick={() => startEditProduct(p)}>
                                <Pencil size={12} /> Edit
                              </button>
                              {confirmDeleteId === p.id ? (
                                <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteProduct(p.id)} disabled={saving}>
                                  Confirm
                                </button>
                              ) : (
                                <button type="button" className="btn btn-glass btn-sm" onClick={() => setConfirmDeleteId(p.id)} aria-label={`Delete ${p.name}`}>
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== RSVPS ===================== */}
          {tab === "rsvps" && (
            <div className="admin-section-stack">
              <div className="admin-panel-head">
                <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>RSVPs</h2>
                <div className="search-box" style={{ maxWidth: 280 }}>
                  <Search size={14} />
                  <input
                    type="search"
                    placeholder="Filter guests or event..."
                    value={rsvpQuery}
                    onChange={(e) => setRsvpQuery(e.target.value)}
                  />
                </div>
              </div>

              <section className="glass admin-panel">
                {filteredRsvps.length === 0 ? (
                  <p className="admin-empty">
                    {role === "admin" ? "No RSVPs match yet." : "Admin permissions required to view RSVPs."}
                  </p>
                ) : (
                  <div className="admin-media-list">
                    {filteredRsvps.map((r) => (
                      <div key={r.id} className="admin-media-row">
                        <div className="admin-row-main">
                          <p className="admin-row-title">{r.name}</p>
                          <p className="mono admin-row-sub">
                            {r.email} · {r.event_id} · {new Date(r.created_at).toLocaleDateString("en-KE")}
                          </p>
                        </div>
                        {role === "admin" && (
                          <div className="admin-row-actions">
                            {confirmDeleteId === r.id ? (
                              <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteRsvp(r.id)}>
                                Confirm
                              </button>
                            ) : (
                              <button type="button" className="btn btn-glass btn-sm" onClick={() => setConfirmDeleteId(r.id)} aria-label={`Delete RSVP for ${r.name}`}>
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== INBOX ===================== */}
          {tab === "messages" && (
            <div className="admin-section-stack">
              <div className="admin-panel-head">
                <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Inbox</h2>
                <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                  {["All", "Booking", "Sponsorship", "Other"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`btn btn-sm ${msgFilter === t ? "btn-primary" : "btn-glass"}`}
                      onClick={() => setMsgFilter(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {filteredMessages.length === 0 ? (
                <div className="glass admin-panel">
                  <p className="admin-empty">
                    {role === "admin" ? "No messages in this filter." : "Admin permissions required to read inbox messages."}
                  </p>
                </div>
              ) : (
                <div style={{ display: "grid", gap: "0.9rem" }}>
                  {filteredMessages.map((m) => (
                    <article key={m.id} className="glass admin-panel" style={{ gap: "0.55rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
                        <div>
                          <span style={{ color: "var(--white)", fontWeight: 700, marginRight: "0.6rem" }}>{m.name}</span>
                          <span className="eyebrow">{m.type} · {new Date(m.created_at).toLocaleDateString("en-KE")}</span>
                        </div>
                        {role === "admin" && (
                          confirmDeleteId === m.id ? (
                            <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteMessage(m.id)}>
                              Confirm Delete
                            </button>
                          ) : (
                            <button type="button" className="btn btn-glass btn-sm" onClick={() => setConfirmDeleteId(m.id)} aria-label="Delete message">
                              <Trash2 size={12} /> Delete
                            </button>
                          )
                        )}
                      </div>
                      <p className="mono" style={{ fontSize: "0.76rem", color: "var(--grey)" }}>{m.email}</p>
                      <p style={{ color: "#cfccc5", fontSize: "0.92rem", lineHeight: 1.6 }}>{m.message}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ===================== ADMIN TEAM ===================== */}
          {tab === "admins" && (
            <div className="admin-section-stack">
              <div>
                <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Admin Accounts</h2>
                <p className="admin-muted">
                  Add trusted team members by assigning a username (or email) and password. They can sign in immediately on <code>/admin</code>.
                </p>
              </div>

              {adminApiReady === false && (
                <div className="notice notice-error" style={{ display: "flex", gap: "0.6rem", alignItems: "flex-start" }}>
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{adminApiError}</span>
                </div>
              )}

              {role === "admin" && adminApiReady !== false && (
                <form onSubmit={handleCreateAdmin} className="glass admin-form-card">
                  <h3 style={{ color: "var(--white)", fontSize: "1.3rem" }}>Add New Admin</h3>
                  <div className="admin-form-grid">
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="new-admin-user">Username or Email</label>
                      <input
                        id="new-admin-user"
                        required
                        value={newAdminUsername}
                        onChange={(e) => setNewAdminUsername(e.target.value)}
                        placeholder="e.g. producer or name@domain.com"
                      />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="new-admin-pass">Password (min 8 chars)</label>
                      <div className="input-icon-wrap">
                        <input
                          id="new-admin-pass"
                          type={showNewAdminPw ? "text" : "password"}
                          required
                          minLength={8}
                          value={newAdminPassword}
                          onChange={(e) => setNewAdminPassword(e.target.value)}
                          placeholder="Assign a strong password"
                          style={{ paddingRight: "2.7rem" }}
                        />
                        <button
                          type="button"
                          className="input-trail-btn"
                          onClick={() => setShowNewAdminPw((v) => !v)}
                          aria-label={showNewAdminPw ? "Hide password" : "Show password"}
                        >
                          {showNewAdminPw ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="admin-form-actions">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                      {saving ? <Loader2 size={13} className="spin-icon" /> : <Plus size={14} />}
                      Create Admin
                    </button>
                  </div>
                </form>
              )}

              <section className="glass admin-panel">
                <p className="eyebrow" style={{ marginBottom: "0.75rem" }}>
                  Active Administrators ({admins.length})
                </p>
                {admins.length === 0 ? (
                  <p className="admin-empty">
                    {adminApiReady === false
                      ? "Configure SUPABASE_SERVICE_ROLE_KEY on the server to view and manage admins here."
                      : "No admin records loaded yet."}
                  </p>
                ) : (
                  <div className="admin-media-list">
                    {admins.map((a) => (
                      <div key={a.id} className="admin-media-row">
                        <div className="admin-row-main">
                          <p className="admin-row-title">
                            {a.username} {a.isSelf && <span className="eyebrow" style={{ marginLeft: "0.4rem" }}>(You)</span>}
                          </p>
                          <p className="mono admin-row-sub">
                            {a.isAlias ? "Username login" : a.email} · Last sign-in:{" "}
                            {a.lastSignInAt ? new Date(a.lastSignInAt).toLocaleDateString("en-KE") : "Never"}
                          </p>
                        </div>
                        {!a.isSelf && role === "admin" && (
                          <div className="admin-row-actions">
                            {confirmDeleteId === a.id ? (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDeleteAdmin(a.id)}
                                disabled={saving}
                              >
                                Confirm Remove
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-glass btn-sm"
                                onClick={() => setConfirmDeleteId(a.id)}
                              >
                                <Trash2 size={12} /> Remove
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== SECURITY / 2FA ===================== */}
          {tab === "security" && (
            <section className="glass admin-panel" style={{ gap: "1rem" }}>
              <div className="admin-panel-head">
                <div>
                  <p className="eyebrow">Two-Factor Authentication</p>
                  <h2 style={{ fontSize: "1.75rem", color: "var(--white)", marginTop: "0.2rem" }}>
                    Authenticator App (2FA)
                  </h2>
                </div>
                {!enrollData && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleEnrollTotp} disabled={submitting}>
                    <KeyRound size={13} /> Add Authenticator
                  </button>
                )}
              </div>

              {verifiedFactors.length === 0 && !enrollData && (
                <p className="admin-empty" style={{ textAlign: "left", padding: "0.5rem 0" }}>
                  No authenticator app linked yet. Adding one requires a 6-digit code whenever you sign in.
                </p>
              )}

              {verifiedFactors.length > 0 && (
                <div className="admin-media-list">
                  {verifiedFactors.map((f) => (
                    <div key={f.id} className="admin-media-row">
                      <div className="admin-row-main">
                        <p className="admin-row-title">{f.friendly_name || "Authenticator App"}</p>
                        <p className="mono admin-row-sub">Verified TOTP factor</p>
                      </div>
                      <button type="button" className="btn btn-glass btn-sm" onClick={() => handleUnenroll(f.id)} disabled={submitting}>
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {enrollData && (
                <form onSubmit={handleConfirmEnroll} style={{ display: "grid", gap: "1rem", paddingTop: "0.75rem", borderTop: "1px solid var(--line)" }}>
                  <p className="admin-muted">
                    Scan this QR code with Google Authenticator, Authy, or 1Password, then enter the 6-digit code.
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
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
