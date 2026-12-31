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
  Search,
  X,
  Camera,
  Receipt,
  Truck,
  UserPlus,
  CalendarClock,
  ArrowUp,
  ArrowDown,
  Save,
} from "lucide-react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseBrowser } from "@/lib/supabase";
import { resolveAdminIdentity } from "@/lib/admin-identity";
import type { Episode, OrderStatus, ProgramSlot } from "@/lib/types";
import type { PodAllowedUser, StoredOrder } from "@/lib/orders-store";
import type { ManagedAdminRecord } from "@/app/api/admin/admins/route";
import AdminImagePicker from "./AdminImagePicker";
import GoogleSignInButton from "./GoogleSignInButton";

type AuthMode = "signin" | "reset";
type AdminTab =
  | "overview"
  | "episodes"
  | "guide"
  | "events"
  | "products"
  | "orders"
  | "pictures"
  | "rsvps"
  | "messages"
  | "admins"
  | "security";

const GUIDE_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

interface DbEpisode {
  id: string;
  title: string;
  published_at: string | null;
  hidden?: boolean | null;
  created_at: string;
}

interface UnifiedEpisode {
  id: string;
  title: string;
  publishedAt: string | null;
  thumbnail: string;
  source: "youtube" | "custom" | "edited";
  hidden: boolean;
  inDb: boolean;
  inYoutube: boolean;
}

interface DbEvent {
  id: string;
  title: string;
  starts_at: string | null;
  venue: string | null;
  status: "upcoming" | "past";
  image_url?: string | null;
  created_at: string;
}

interface DbProduct {
  id: string;
  name: string;
  description?: string | null;
  price_kes: number;
  sizes: string[];
  active: boolean;
  image_url?: string | null;
  created_at: string;
}

interface DbGalleryPhoto {
  id: string;
  title: string;
  caption: string;
  category: "Studio" | "Live Session" | "Merch" | "Behind the Scenes";
  image_url: string;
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
  const [roleError, setRoleError] = useState<string | null>(null);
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
  const [galleryPhotos, setGalleryPhotos] = useState<DbGalleryPhoto[]>([]);
  const [galleryMissingTable, setGalleryMissingTable] = useState(false);
  const [rsvps, setRsvps] = useState<RsvpRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [orders, setOrders] = useState<StoredOrder[]>([]);
  const [podUsers, setPodUsers] = useState<PodAllowedUser[]>([]);
  const [podEmailInput, setPodEmailInput] = useState("");
  const [podNameInput, setPodNameInput] = useState("");
  const [podNoteInput, setPodNoteInput] = useState("");
  const [managedAdmins, setManagedAdmins] = useState<ManagedAdminRecord[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminNote, setNewAdminNote] = useState("");
  const [guideItems, setGuideItems] = useState<ProgramSlot[]>([]);
  const [guideSaving, setGuideSaving] = useState(false);
  const [guideSyncNotice, setGuideSyncNotice] = useState<string | null>(null);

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
  const [evImageUrl, setEvImageUrl] = useState("");
  const [showEvForm, setShowEvForm] = useState(false);

  // Product form
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prName, setPrName] = useState("");
  const [prDescription, setPrDescription] = useState("");
  const [prPrice, setPrPrice] = useState("");
  const [prSizes, setPrSizes] = useState("S, M, L, XL");
  const [prActive, setPrActive] = useState(true);
  const [prImageUrl, setPrImageUrl] = useState("");
  const [showPrForm, setShowPrForm] = useState(false);

  // Picture / Gallery form
  const [showPicForm, setShowPicForm] = useState(false);
  const [picTitle, setPicTitle] = useState("");
  const [picCaption, setPicCaption] = useState("");
  const [picCategory, setPicCategory] = useState<DbGalleryPhoto["category"]>("Studio");
  const [picImageUrl, setPicImageUrl] = useState("");
  const [copiedPhotoId, setCopiedPhotoId] = useState<string | null>(null);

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
        setRoleError(null);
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
        const [accessRes, profRes] = await Promise.all([
          fetch("/api/account/access", {
            headers: { Authorization: `Bearer ${activeSession.access_token}` },
            cache: "no-store",
          })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
          supabase
            .from("profiles")
            .select("role")
            .eq("id", activeSession.user.id)
            .maybeSingle(),
        ]);

        if (accessRes?.isAdmin || (!profRes.error && profRes.data?.role === "admin")) {
          setRole("admin");
          setRoleError(null);
        } else if (profRes.error && !accessRes) {
          setRole("unknown");
          setRoleError(profRes.error.message || "Could not verify admin role in Supabase.");
        } else {
          setRole("fan");
          setRoleError(null);
        }
      } catch (err) {
        setRole("unknown");
        setRoleError(err instanceof Error ? err.message : "Could not reach Supabase.");
      }
    },
    [supabase],
  );

  const loadWorkspaceData = useCallback(async () => {
    if (!supabase || !session?.user) return;
    setLoadingData(true);
    try {
      const [epRes, evRes, prRes, galRes, rsRes, msRes, ytRes, metaRes, ordRes, admRes, guideRes] = await Promise.all([
        supabase.from("episodes").select("*").order("published_at", { ascending: false, nullsFirst: false }),
        supabase.from("events").select("*").order("starts_at", { ascending: false, nullsFirst: false }),
        supabase.from("products").select("*").order("created_at", { ascending: false }),
        supabase.from("gallery_photos").select("*").order("created_at", { ascending: false }),
        supabase.from("rsvps").select("*").order("created_at", { ascending: false }).limit(200),
        supabase.from("messages").select("*").order("created_at", { ascending: false }).limit(200),
        fetch("/api/episodes?raw=1").then((r) => (r.ok ? r.json() : { episodes: [] })).catch(() => ({ episodes: [] })),
        fetch("/api/catalog-meta", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : { products: {}, events: {} }))
          .catch(() => ({ products: {}, events: {} })),
        fetch("/api/admin/orders", {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        })
          .then((r) => (r.ok ? r.json() : { orders: [], podUsers: [] }))
          .catch(() => ({ orders: [], podUsers: [] })),
        fetch("/api/admin/admins", {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        })
          .then((r) => (r.ok ? r.json() : { admins: [] }))
          .catch(() => ({ admins: [] })),
        fetch("/api/program-guide", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : { items: [] }))
          .catch(() => ({ items: [] })),
      ]);

      const metaProducts = (metaRes?.products ?? {}) as Record<string, { imageUrl?: string | null; description?: string }>;
      const metaEvents = (metaRes?.events ?? {}) as Record<string, { imageUrl?: string | null }>;

      setEpisodes(epRes.error ? [] : ((epRes.data as DbEpisode[]) ?? []));
      setEvents(
        evRes.error
          ? []
          : ((evRes.data as DbEvent[]) ?? []).map((ev) => ({
              ...ev,
              image_url: ev.image_url || metaEvents[ev.id]?.imageUrl || null,
            })),
      );
      setProducts(
        prRes.error
          ? []
          : ((prRes.data as DbProduct[]) ?? []).map((p) => ({
              ...p,
              image_url: p.image_url || metaProducts[p.id]?.imageUrl || null,
              description: p.description || metaProducts[p.id]?.description || "",
            })),
      );
      if (galRes.error) {
        setGalleryPhotos([]);
        setGalleryMissingTable(galRes.error.message.includes("gallery_photos") || galRes.error.code === "42P01");
      } else {
        setGalleryPhotos((galRes.data as DbGalleryPhoto[]) ?? []);
        setGalleryMissingTable(false);
      }
      setRsvps(rsRes.error ? [] : ((rsRes.data as RsvpRow[]) ?? []));
      setMessages(msRes.error ? [] : ((msRes.data as MessageRow[]) ?? []));
      setOrders(Array.isArray(ordRes?.orders) ? ordRes.orders : []);
      setPodUsers(Array.isArray(ordRes?.podUsers) ? ordRes.podUsers : []);
      setManagedAdmins(Array.isArray(admRes?.admins) ? admRes.admins : []);
      if (Array.isArray(guideRes?.items) && guideRes.items.length > 0) {
        setGuideItems(guideRes.items as ProgramSlot[]);
      }
      setYtEpisodes(Array.isArray(ytRes?.episodes) ? ytRes.episodes.filter((e: Episode) => !e.placeholder) : []);
    } finally {
      setLoadingData(false);
    }
  }, [supabase, session]);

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
    if (session && !mfaChallengeFactorId && role === "admin") {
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

  function startEditEpisode(ep: { id: string; title: string; publishedAt: string | null }) {
    setEditingEpisodeId(ep.id);
    setEpVideoInput(ep.id);
    setEpTitle(ep.title);
    setEpPublished(toDatetimeLocal(ep.publishedAt));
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
      flash(true, editingEpisodeId ? "Episode updated on the live site." : "Episode published.");
      resetEpisodeForm();
      await loadWorkspaceData();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteOrHideEpisode(ep: UnifiedEpisode) {
    if (!supabase) return;
    setSaving(true);
    try {
      if (ep.inYoutube) {
        const { error } = await supabase.from("episodes").upsert(
          {
            id: ep.id,
            title: ep.title,
            published_at: ep.publishedAt || null,
            hidden: true,
          },
          { onConflict: "id" },
        );
        if (error) {
          if (error.message.includes("hidden")) {
            flash(false, "Re-run the latest supabase/schema.sql in Supabase SQL Editor to enable hiding YouTube episodes.");
          } else {
            flash(false, error.message);
          }
          return;
        }
        setConfirmDeleteId(null);
        flash(true, `"${ep.title}" removed from the public site. You can restore it below anytime.`);
      } else {
        const { error } = await supabase.from("episodes").delete().eq("id", ep.id);
        if (error) {
          flash(false, error.message);
          return;
        }
        setConfirmDeleteId(null);
        flash(true, "Episode deleted.");
      }
      await loadWorkspaceData();
    } finally {
      setSaving(false);
    }
  }

  async function handleRestoreEpisode(ep: UnifiedEpisode) {
    if (!supabase) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("episodes")
        .update({ hidden: false })
        .eq("id", ep.id);
      if (error) {
        flash(false, error.message);
        return;
      }
      flash(true, `"${ep.title}" restored to the public site.`);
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
    setEvImageUrl("");
    setShowEvForm(false);
  }

  function startEditEvent(ev: DbEvent) {
    setEditingEventId(ev.id);
    setEvTitle(ev.title);
    setEvStartsAt(toDatetimeLocal(ev.starts_at));
    setEvVenue(ev.venue ?? "");
    setEvStatus(ev.status);
    setEvImageUrl(ev.image_url ?? "");
    setShowEvForm(true);
    setTab("events");
  }

  async function handleSaveEvent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    try {
      const basePayload = {
        title: evTitle.trim(),
        starts_at: evStartsAt ? new Date(evStartsAt).toISOString() : null,
        venue: evVenue.trim() || null,
        status: evStatus,
      };
      const imageVal = evImageUrl.trim() || null;
      const fullPayload = {
        ...basePayload,
        image_url: imageVal,
      };
      const saveEventRow = (payload: Record<string, unknown>) =>
        editingEventId
          ? supabase.from("events").update(payload).eq("id", editingEventId).select("id").single()
          : supabase.from("events").insert(payload).select("id").single();

      let saveRes = await saveEventRow(fullPayload);
      if (saveRes.error && saveRes.error.message.includes("image_url")) {
        saveRes = await saveEventRow(basePayload);
      }

      if (saveRes.error) {
        flash(false, saveRes.error.message);
        return;
      }

      const savedEventId = saveRes.data?.id ? String(saveRes.data.id) : editingEventId;
      if (savedEventId && session?.access_token) {
        await fetch("/api/catalog-meta", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            kind: "event",
            id: savedEventId,
            imageUrl: imageVal,
          }),
        }).catch(() => null);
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
      if (session?.access_token) {
        await fetch("/api/catalog-meta", {
          method: "DELETE",
          headers: {
            "content-type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ kind: "event", id }),
        }).catch(() => null);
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
    setPrDescription("");
    setPrPrice("");
    setPrSizes("S, M, L, XL");
    setPrActive(true);
    setPrImageUrl("");
    setShowPrForm(false);
  }

  function startEditProduct(p: DbProduct) {
    setEditingProductId(p.id);
    setPrName(p.name);
    setPrDescription(p.description ?? "");
    setPrPrice(String(p.price_kes));
    setPrSizes(p.sizes.join(", "));
    setPrActive(p.active);
    setPrImageUrl(p.image_url ?? "");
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
      const basePayload = {
        name: prName.trim(),
        price_kes: Math.round(priceNum),
        sizes: sizesArr,
        active: prActive,
      };
      const imageVal = prImageUrl.trim() || null;
      const descVal = prDescription.trim();
      const fullPayload = {
        ...basePayload,
        image_url: imageVal,
        description: descVal,
      };

      const savePayload = (payload: Record<string, unknown>) =>
        editingProductId
          ? supabase.from("products").update(payload).eq("id", editingProductId).select("id").single()
          : supabase.from("products").insert(payload).select("id").single();

      let saveRes = await savePayload(fullPayload);

      if (saveRes.error && (saveRes.error.message.includes("image_url") || saveRes.error.message.includes("description"))) {
        const partialPayload: Record<string, unknown> = { ...basePayload };
        if (!saveRes.error.message.includes("image_url")) partialPayload.image_url = imageVal;
        if (!saveRes.error.message.includes("description")) partialPayload.description = descVal;

        saveRes = await savePayload(partialPayload);

        if (saveRes.error && (saveRes.error.message.includes("image_url") || saveRes.error.message.includes("description"))) {
          saveRes = await savePayload(basePayload);
        }
      }

      if (saveRes.error) {
        flash(false, saveRes.error.message);
        return;
      }

      const savedProductId = saveRes.data?.id ? String(saveRes.data.id) : editingProductId;
      if (savedProductId && session?.access_token) {
        await fetch("/api/catalog-meta", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            kind: "product",
            id: savedProductId,
            imageUrl: imageVal,
            description: descVal,
          }),
        }).catch(() => null);
      }

      flash(true, editingProductId ? "Product updated." : "Product created.");
      resetProductForm();
      await loadWorkspaceData();
    } finally {
      setSaving(false);
    }
  }

  // ===================== PICTURES / GALLERY CRUD =====================
  function resetPictureForm() {
    setPicTitle("");
    setPicCaption("");
    setPicCategory("Studio");
    setPicImageUrl("");
    setShowPicForm(false);
  }

  async function handleSaveGalleryPhoto(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    if (!picImageUrl.trim()) {
      flash(false, "Upload a picture or paste an image URL first.");
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.from("gallery_photos").insert({
        title: picTitle.trim() || "Studio Frame",
        caption: picCaption.trim(),
        category: picCategory,
        image_url: picImageUrl.trim(),
      });
      if (error) {
        if (error.message.includes("gallery_photos")) {
          flash(false, "Run the latest supabase/schema.sql in Supabase SQL Editor to enable the Studio Pictures gallery.");
        } else {
          flash(false, error.message);
        }
        return;
      }
      flash(true, "Picture posted to the Studio Gallery.");
      resetPictureForm();
      await loadWorkspaceData();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteGalleryPhoto(id: string) {
    if (!supabase) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("gallery_photos").delete().eq("id", id);
      if (error) {
        flash(false, error.message);
        return;
      }
      setConfirmDeleteId(null);
      flash(true, "Picture removed.");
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
      if (session?.access_token) {
        await fetch("/api/catalog-meta", {
          method: "DELETE",
          headers: {
            "content-type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ kind: "product", id }),
        }).catch(() => null);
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
                        {mode === "signin" ? "Admin Panel Sign In" : "Reset Password"}
                      </h2>
                      <p style={{ color: "var(--grey)", fontSize: "0.86rem", marginTop: "0.25rem" }}>
                        {mode === "signin"
                          ? "Sign in with your approved admin Google account or email."
                          : "Enter your admin email to receive a reset link."}
                      </p>
                    </div>

                    {mode === "signin" && (
                      <>
                        <GoogleSignInButton
                          nextPath="/admin"
                          onError={(msg) => flash(false, msg)}
                        />
                        <div className="auth-divider">
                          <span className="mono">OR SIGN IN WITH EMAIL</span>
                        </div>
                      </>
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
  const dbEpMap = new Map(episodes.map((e) => [e.id, e]));
  const ytEpIds = new Set(ytEpisodes.map((e) => e.id));
  const unifiedEpisodes: UnifiedEpisode[] = [];

  for (const ep of ytEpisodes) {
    const ov = dbEpMap.get(ep.id);
    unifiedEpisodes.push({
      id: ep.id,
      title: ov?.title || ep.title,
      publishedAt: ov?.published_at || ep.publishedAt || null,
      thumbnail: ep.thumbnail,
      source: ov ? "edited" : "youtube",
      hidden: Boolean(ov?.hidden),
      inDb: Boolean(ov),
      inYoutube: true,
    });
  }
  for (const row of episodes) {
    if (ytEpIds.has(row.id)) continue;
    unifiedEpisodes.push({
      id: row.id,
      title: row.title,
      publishedAt: row.published_at,
      thumbnail: `https://i.ytimg.com/vi/${row.id}/hqdefault.jpg`,
      source: "custom",
      hidden: Boolean(row.hidden),
      inDb: true,
      inYoutube: false,
    });
  }
  unifiedEpisodes.sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""));

  const liveEpisodes = unifiedEpisodes.filter((e) => !e.hidden);
  const hiddenEpisodes = unifiedEpisodes.filter((e) => e.hidden);
  const eventTitleById = new Map(events.map((ev) => [ev.id, ev.title]));
  const verifiedFactors = factors.filter((f) => f.status === "verified");

  const filteredRsvps = rsvps.filter((r) => {
    const q = rsvpQuery.trim().toLowerCase();
    if (!q) return true;
    const evTitle = (eventTitleById.get(r.event_id) ?? "").toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      r.event_id.toLowerCase().includes(q) ||
      evTitle.includes(q)
    );
  });

  const filteredMessages = messages.filter((m) =>
    msgFilter === "All" ? true : m.type === msgFilter,
  );

  if (role !== "admin") {
    return (
      <div className="auth-shell">
        <div className="auth-card glass-strong" style={{ textAlign: "center" }}>
          <Lock size={28} color="#f3c4c3" style={{ margin: "0 auto" }} />
          <div>
            <p className="eyebrow">08 · Studio Control</p>
            <h1 style={{ fontSize: "clamp(1.9rem, 4vw, 2.5rem)", color: "var(--white)", marginTop: "0.25rem" }}>
              Admin Access Required
            </h1>
            <p style={{ color: "var(--grey)", fontSize: "0.9rem", lineHeight: 1.55, marginTop: "0.45rem" }}>
              {roleError
                ? `Could not verify admin role: ${roleError}`
                : `${user.email || "This account"} does not have Admin privileges. Ask an existing admin to add your email under Admin Panel -> Admins.`}
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.65rem", justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/account" className="btn btn-primary btn-sm">
              Go to Account
            </Link>
            <button type="button" className="btn btn-glass btn-sm" onClick={handleSignOut}>
              <LogOut size={13} /> Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; Icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: "overview", label: "Overview", Icon: LayoutDashboard },
    { id: "episodes", label: "Episodes", Icon: Tv, badge: liveEpisodes.length },
    { id: "guide", label: "Guide", Icon: CalendarClock, badge: guideItems.length },
    { id: "events", label: "Events", Icon: Ticket, badge: events.length },
    { id: "products", label: "Shop", Icon: ShoppingBag, badge: products.length },
    { id: "orders", label: "Orders & POD", Icon: Receipt, badge: orders.length },
    { id: "pictures", label: "Pictures", Icon: Camera, badge: galleryPhotos.length },
    { id: "rsvps", label: "RSVPs", Icon: Ticket, badge: rsvps.length },
    { id: "messages", label: "Inbox", Icon: MessageSquare, badge: messages.length },
    { id: "admins", label: "Admins", Icon: UserPlus, badge: managedAdmins.length },
    { id: "security", label: "Security", Icon: ShieldCheck },
  ];

  const galleryQuickList = galleryPhotos.map((g) => ({
    id: g.id,
    title: g.title || g.category,
    imageUrl: g.image_url,
  }));

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="eyebrow">08 · Studio Control</p>
          <h1 style={{ fontSize: "clamp(2.4rem, 5vw, 4rem)", color: "var(--white)", marginTop: "0.2rem" }}>
            Admin Panel
          </h1>
        </div>

        <div className="admin-user-bar glass">
          <div className="admin-avatar">{initials}</div>
          <div style={{ minWidth: 0 }}>
            <p className="admin-user-name">{displayHandle}</p>
            <p className="mono admin-user-role">Administrator</p>
          </div>
          <button
            type="button"
            className="btn btn-glass btn-sm"
            onClick={async () => {
              await loadRoleAndMfa(session);
              await loadWorkspaceData();
            }}
            disabled={loadingData}
            title="Refresh live data and role"
          >
            <RefreshCw size={13} className={loadingData ? "spin-icon" : undefined} />
          </button>
          <button type="button" className="btn btn-glass btn-sm" onClick={handleSignOut}>
            <LogOut size={13} />
            Sign Out
          </button>
        </div>
      </header>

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
                  { label: "Published", value: liveEpisodes.length, target: "episodes" as AdminTab, Icon: Tv },
                  { label: "Hidden", value: hiddenEpisodes.length, target: "episodes" as AdminTab, Icon: Tv },
                  { label: "Events", value: events.length, target: "events" as AdminTab, Icon: Ticket },
                  { label: "Shop Items", value: products.length, target: "products" as AdminTab, Icon: ShoppingBag },
                  { label: "Pictures", value: galleryPhotos.length, target: "pictures" as AdminTab, Icon: Camera },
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
                  onClick={() => {
                    resetPictureForm();
                    setShowPicForm(true);
                    setTab("pictures");
                  }}
                >
                  <Camera size={14} /> Post Picture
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

                {liveEpisodes.length === 0 ? (
                  <p className="admin-empty">No live broadcasts available right now.</p>
                ) : (
                  <div className="admin-media-list">
                    {liveEpisodes.slice(0, 5).map((ep) => (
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
                            {ep.publishedAt ? new Date(ep.publishedAt).toLocaleDateString("en-KE") : "—"} ·{" "}
                            {ep.source === "custom" ? "Custom" : ep.source === "edited" ? "Edited" : "YouTube Live"}
                          </p>
                        </div>
                        <div className="admin-row-actions">
                          <Link href={`/episodes/${ep.id}`} className="btn btn-glass btn-sm">
                            Watch
                          </Link>
                          {role === "admin" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-glass btn-sm"
                                onClick={() => startEditEpisode(ep)}
                              >
                                <Pencil size={12} /> Edit
                              </button>
                              {confirmDeleteId === ep.id ? (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeleteOrHideEpisode(ep)}
                                  disabled={saving}
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-glass btn-sm"
                                  onClick={() => setConfirmDeleteId(ep.id)}
                                  aria-label={`Remove ${ep.title}`}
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

              {/* Unified All Posted Episodes */}
              <section className="glass admin-panel">
                <p className="eyebrow" style={{ marginBottom: "0.75rem" }}>
                  Published Episodes ({liveEpisodes.length})
                </p>
                {liveEpisodes.length === 0 ? (
                  <p className="admin-empty">
                    No published episodes yet. Click Add Episode above to publish one.
                  </p>
                ) : (
                  <div className="admin-media-list">
                    {liveEpisodes.map((ep) => (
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
                            {ep.publishedAt ? new Date(ep.publishedAt).toLocaleDateString("en-KE") : "No date"} ·{" "}
                            {ep.source === "custom" ? "Custom" : ep.source === "edited" ? "Edited on Site" : "YouTube Live"}
                          </p>
                        </div>
                        <div className="admin-row-actions">
                          <Link href={`/episodes/${ep.id}`} className="btn btn-glass btn-sm">
                            <ExternalLink size={12} /> Watch
                          </Link>
                          {role === "admin" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-glass btn-sm"
                                onClick={() => startEditEpisode(ep)}
                              >
                                <Pencil size={12} /> Edit
                              </button>
                              {confirmDeleteId === ep.id ? (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeleteOrHideEpisode(ep)}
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
                                  <Trash2 size={12} /> Delete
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

              {hiddenEpisodes.length > 0 && (
                <section className="glass admin-panel">
                  <p className="eyebrow" style={{ marginBottom: "0.75rem" }}>
                    Hidden From Site ({hiddenEpisodes.length})
                  </p>
                  <div className="admin-media-list">
                    {hiddenEpisodes.map((ep) => (
                      <div key={ep.id} className="admin-media-row" style={{ opacity: 0.72 }}>
                        <img
                          src={ep.thumbnail}
                          alt=""
                          className="admin-row-thumb"
                          referrerPolicy="no-referrer"
                        />
                        <div className="admin-row-main">
                          <p className="admin-row-title">{ep.title}</p>
                          <p className="mono admin-row-sub">Removed from public site</p>
                        </div>
                        {role === "admin" && (
                          <div className="admin-row-actions">
                            <button
                              type="button"
                              className="btn btn-glass btn-sm"
                              onClick={() => handleRestoreEpisode(ep)}
                              disabled={saving}
                            >
                              Restore
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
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
                  <AdminImagePicker
                    label="Event Cover Picture (optional)"
                    value={evImageUrl}
                    onChange={setEvImageUrl}
                    supabase={supabase!}
                    accessToken={session?.access_token}
                    folder="events"
                    galleryUrls={galleryQuickList}
                  />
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
                        <img
                          src={ev.image_url || "/images/studio-atmosphere.jpg"}
                          alt=""
                          className="admin-row-thumb"
                          referrerPolicy="no-referrer"
                        />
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
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="pr-desc">Product Description</label>
                    <textarea
                      id="pr-desc"
                      rows={3}
                      maxLength={800}
                      value={prDescription}
                      onChange={(e) => setPrDescription(e.target.value)}
                      placeholder="Fabric weight, fit details, print finish, care notes, or edition story..."
                    />
                  </div>
                  <AdminImagePicker
                    label="Product Photo"
                    value={prImageUrl}
                    onChange={setPrImageUrl}
                    supabase={supabase!}
                    accessToken={session?.access_token}
                    folder="products"
                    galleryUrls={galleryQuickList}
                  />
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
                        {p.image_url && (
                          <img
                            src={p.image_url}
                            alt=""
                            className="admin-row-thumb"
                            referrerPolicy="no-referrer"
                          />
                        )}
                        <div className="admin-row-main">
                          <p className="admin-row-title">{p.name}</p>
                          <p className="mono admin-row-sub">
                            KES {p.price_kes.toLocaleString()} · Sizes: {p.sizes.join(", ") || "One Size"}
                          </p>
                          {p.description && (
                            <p className="admin-muted" style={{ fontSize: "0.78rem", marginTop: "0.2rem" }}>
                              {p.description.length > 90 ? `${p.description.slice(0, 90)}…` : p.description}
                            </p>
                          )}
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

          {/* ===================== PICTURES / GALLERY ===================== */}
          {tab === "pictures" && (
            <div className="admin-section-stack">
              <div className="admin-panel-head">
                <div>
                  <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Pictures &amp; Studio Gallery</h2>
                  <p className="admin-muted">
                    Upload photos to showcase on About &amp; Studio Gallery, or copy links to attach to Merch and Events.
                  </p>
                </div>
                {role === "admin" && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      resetPictureForm();
                      setShowPicForm((v) => !v);
                    }}
                  >
                    <Camera size={14} /> {showPicForm ? "Close Uploader" : "Post Picture"}
                  </button>
                )}
              </div>

              {galleryMissingTable && (
                <div className="notice notice-error">
                  Run the latest <strong>supabase/schema.sql</strong> in your Supabase SQL Editor once to enable the Studio Pictures gallery and image storage bucket.
                </div>
              )}

              {showPicForm && role === "admin" && (
                <form onSubmit={handleSaveGalleryPhoto} className="glass admin-form-card">
                  <h3 style={{ color: "var(--white)", fontSize: "1.3rem" }}>Post New Picture</h3>
                  <AdminImagePicker
                    label="Select or Drop Photo"
                    value={picImageUrl}
                    onChange={setPicImageUrl}
                    supabase={supabase!}
                    accessToken={session?.access_token}
                    folder="gallery"
                  />
                  <div className="admin-form-grid">
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="pic-title">Title</label>
                      <input
                        id="pic-title"
                        required
                        maxLength={140}
                        value={picTitle}
                        onChange={(e) => setPicTitle(e.target.value)}
                        placeholder="Studio Night / Merch Drop"
                      />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="pic-category">Category</label>
                      <select
                        id="pic-category"
                        value={picCategory}
                        onChange={(e) => setPicCategory(e.target.value as DbGalleryPhoto["category"])}
                      >
                        <option value="Studio">Studio</option>
                        <option value="Live Session">Live Session</option>
                        <option value="Merch">Merch</option>
                        <option value="Behind the Scenes">Behind the Scenes</option>
                      </select>
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="pic-caption">Caption (optional)</label>
                      <input
                        id="pic-caption"
                        maxLength={500}
                        value={picCaption}
                        onChange={(e) => setPicCaption(e.target.value)}
                        placeholder="Short note shown under the picture"
                      />
                    </div>
                  </div>
                  <div className="admin-form-actions">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={saving || !picImageUrl.trim()}>
                      {saving && <Loader2 size={13} className="spin-icon" />}
                      Publish Picture
                    </button>
                    <button type="button" className="btn btn-glass btn-sm" onClick={resetPictureForm}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <section className="glass admin-panel">
                {galleryPhotos.length === 0 ? (
                  <p className="admin-empty">
                    No studio pictures posted yet. Click Post Picture above to upload your first photo.
                  </p>
                ) : (
                  <div className="admin-gallery-grid">
                    {galleryPhotos.map((photo) => (
                      <article key={photo.id} className="admin-gallery-card">
                        <div className="admin-gallery-media">
                          <img
                            src={photo.image_url}
                            alt={photo.title || "Studio picture"}
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="admin-gallery-body">
                          <span className="eyebrow">{photo.category}</span>
                          <h4>{photo.title || "Untitled Frame"}</h4>
                          {photo.caption && (
                            <p style={{ color: "var(--grey)", fontSize: "0.82rem", lineHeight: 1.45 }}>
                              {photo.caption}
                            </p>
                          )}
                          <div className="admin-gallery-actions">
                            <button
                              type="button"
                              className="btn btn-glass btn-sm"
                              onClick={() => {
                                navigator.clipboard?.writeText(photo.image_url);
                                setCopiedPhotoId(photo.id);
                                setTimeout(() => setCopiedPhotoId(null), 1600);
                              }}
                            >
                              {copiedPhotoId === photo.id ? <Check size={12} /> : <Copy size={12} />}
                              {copiedPhotoId === photo.id ? "Copied" : "Copy Link"}
                            </button>
                            {role === "admin" && (
                              confirmDeleteId === photo.id ? (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeleteGalleryPhoto(photo.id)}
                                  disabled={saving}
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-glass btn-sm"
                                  onClick={() => setConfirmDeleteId(photo.id)}
                                  aria-label={`Delete ${photo.title}`}
                                >
                                  <Trash2 size={12} />
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== ORDERS & PAY ON DELIVERY ===================== */}
          {tab === "orders" && (
            <div className="admin-section-stack">
              <div className="admin-panel-head">
                <div>
                  <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Orders &amp; Pay on Delivery</h2>
                  <p className="mono" style={{ fontSize: "0.75rem", color: "var(--grey)", marginTop: "0.2rem" }}>
                    Standard users pay first; only approved emails below can select Pay on Delivery.
                  </p>
                </div>
              </div>

              {/* Approved Pay-on-Delivery Allowlist */}
              <section className="glass admin-panel" style={{ gap: "1rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Truck size={16} color="#86efac" />
                  <h3 style={{ color: "var(--white)", fontSize: "1.25rem" }}>
                    Approved Pay-on-Delivery Accounts ({podUsers.length})
                  </h3>
                </div>

                {role === "admin" && (
                  <form
                    className="grid-2"
                    style={{ gap: "0.75rem", alignItems: "end" }}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!session?.access_token) return;
                      setSaving(true);
                      try {
                        const res = await fetch("/api/admin/orders", {
                          method: "POST",
                          headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${session.access_token}`,
                          },
                          body: JSON.stringify({
                            email: podEmailInput,
                            name: podNameInput,
                            note: podNoteInput,
                          }),
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          flash(false, data.error ?? "Could not approve account.");
                          return;
                        }
                        setPodUsers(Array.isArray(data.podUsers) ? data.podUsers : []);
                        setPodEmailInput("");
                        setPodNameInput("");
                        setPodNoteInput("");
                        flash(true, "Pay on Delivery enabled for user.");
                      } finally {
                        setSaving(false);
                      }
                    }}
                  >
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="pod-email">Customer Email (Google / Account)</label>
                      <input
                        id="pod-email"
                        type="email"
                        required
                        value={podEmailInput}
                        onChange={(e) => setPodEmailInput(e.target.value)}
                        placeholder="vipbuyer@gmail.com"
                      />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="pod-name">Name / Note (Optional)</label>
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <input
                          id="pod-name"
                          value={podNameInput}
                          onChange={(e) => setPodNameInput(e.target.value)}
                          placeholder="Client name or studio VIP"
                        />
                        <button type="submit" className="btn btn-primary btn-sm" disabled={saving} style={{ flexShrink: 0 }}>
                          <Plus size={13} /> Allow POD
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {podUsers.length === 0 ? (
                  <p className="admin-empty">
                    No Pay-on-Delivery accounts added yet. Currently all customers must complete Payment First.
                  </p>
                ) : (
                  <div className="admin-media-list">
                    {podUsers.map((u) => (
                      <div key={u.email} className="admin-media-row">
                        <div className="admin-row-main">
                          <p className="admin-row-title">{u.email}</p>
                          <p className="mono admin-row-sub">
                            {u.name ? `${u.name} · ` : ""}Added {new Date(u.addedAt).toLocaleDateString("en-KE")}
                          </p>
                        </div>
                        {role === "admin" && (
                          <button
                            type="button"
                            className="btn btn-glass btn-sm"
                            disabled={saving}
                            onClick={async () => {
                              if (!session?.access_token) return;
                              setSaving(true);
                              try {
                                const res = await fetch("/api/admin/orders", {
                                  method: "DELETE",
                                  headers: {
                                    "Content-Type": "application/json",
                                    Authorization: `Bearer ${session.access_token}`,
                                  },
                                  body: JSON.stringify({ email: u.email }),
                                });
                                const data = await res.json().catch(() => ({}));
                                if (res.ok) {
                                  setPodUsers(Array.isArray(data.podUsers) ? data.podUsers : []);
                                  flash(true, `Removed Pay on Delivery for ${u.email}.`);
                                }
                              } finally {
                                setSaving(false);
                              }
                            }}
                          >
                            <Trash2 size={12} /> Revoke
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Submitted Orders List */}
              <section className="glass admin-panel" style={{ gap: "1rem" }}>
                <h3 style={{ color: "var(--white)", fontSize: "1.25rem" }}>
                  Customer Orders ({orders.length})
                </h3>
                {orders.length === 0 ? (
                  <p className="admin-empty">No orders submitted yet.</p>
                ) : (
                  <div style={{ display: "grid", gap: "0.85rem" }}>
                    {orders.map((ord) => (
                      <article key={ord.id} className="admin-order-card">
                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
                          <div>
                            <strong style={{ color: "var(--white)", fontSize: "1.05rem" }}>
                              {ord.receiptNo} · KES {ord.totalKes.toLocaleString()}
                            </strong>
                            <p className="mono" style={{ fontSize: "0.74rem", color: "var(--grey)", marginTop: "0.15rem" }}>
                              {ord.customerName} ({ord.userEmail}) · {ord.phone}
                            </p>
                          </div>
                          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", alignItems: "center" }}>
                            <span className="mono admin-order-badge">
                              {ord.paymentMethod === "pay_on_delivery" ? "Pay on Delivery" : `Payment First (${ord.paymentReference})`}
                            </span>
                            {role === "admin" && (
                              <select
                                aria-label={`Status for ${ord.receiptNo}`}
                                value={ord.paymentStatus}
                                onChange={async (e) => {
                                  const nextStatus = e.target.value as OrderStatus;
                                  if (!session?.access_token) return;
                                  const res = await fetch("/api/admin/orders", {
                                    method: "PATCH",
                                    headers: {
                                      "Content-Type": "application/json",
                                      Authorization: `Bearer ${session.access_token}`,
                                    },
                                    body: JSON.stringify({ orderId: ord.id, paymentStatus: nextStatus }),
                                  });
                                  if (res.ok) {
                                    setOrders((prev) =>
                                      prev.map((x) => (x.id === ord.id ? { ...x, paymentStatus: nextStatus } : x)),
                                    );
                                    flash(true, `${ord.receiptNo} marked ${nextStatus.replace(/_/g, " ")}.`);
                                  }
                                }}
                                style={{ width: "auto", padding: "0.35rem 0.6rem", fontSize: "0.76rem" }}
                              >
                                <option value="awaiting_verification">Awaiting Verification</option>
                                <option value="paid">Paid</option>
                                <option value="pay_on_delivery">Pay on Delivery</option>
                                <option value="dispatched">Dispatched</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                            )}
                          </div>
                        </div>
                        <p className="mono" style={{ fontSize: "0.75rem", color: "#cbc8c0" }}>
                          {ord.items.map((i) => `${i.name} (${i.size}) ×${i.qty}`).join(" · ")}
                          {ord.deliveryNote ? ` — Delivery: ${ord.deliveryNote}` : ""}
                        </p>
                      </article>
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
                            {r.email} · {eventTitleById.get(r.event_id) ?? r.event_id} ·{" "}
                            {new Date(r.created_at).toLocaleDateString("en-KE")}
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

          {/* ===================== PROGRAMME GUIDE ===================== */}
          {tab === "guide" && (
            <div className="admin-section-stack">
              <div className="admin-panel-head">
                <div>
                  <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Programme Guide</h2>
                  <p className="admin-muted">
                    Update the weekly lineup shown on Home, Live, and About. Live shows glow red automatically whenever YouTube is streaming on that day; Pre-Recorded shows display a Watch button linking to your chosen video or episode.
                  </p>
                </div>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-glass btn-sm"
                    onClick={() => {
                      const nextId = `slot-${Date.now().toString(36)}`;
                      setGuideItems((prev) => [
                        ...prev,
                        {
                          id: nextId,
                          day: "Wednesday",
                          show: "",
                          time: "Weekly Broadcast",
                          format: "live",
                          linkUrl: "",
                        },
                      ]);
                    }}
                  >
                    <Plus size={13} /> Add Show
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={guideSaving || guideItems.length === 0}
                    onClick={async () => {
                      if (!session?.access_token) return;
                      const cleaned = guideItems.filter((item) => item.show.trim().length > 0);
                      if (cleaned.length === 0) {
                        flash(false, "Please enter a show title before saving.");
                        return;
                      }
                      setGuideSaving(true);
                      setGuideSyncNotice(null);
                      try {
                        const res = await fetch("/api/program-guide", {
                          method: "PUT",
                          headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${session.access_token}`,
                          },
                          body: JSON.stringify({ items: cleaned }),
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          flash(false, data.error ?? "Could not save Programme Guide.");
                          return;
                        }
                        if (Array.isArray(data.items)) {
                          setGuideItems(data.items as ProgramSlot[]);
                        }
                        if (data.syncedToDb === false) {
                          setGuideSyncNotice(
                            "Saved locally. To persist Programme Guide edits across Vercel deployments, re-run the latest supabase/schema.sql in Supabase SQL Editor.",
                          );
                          flash(true, "Programme Guide saved locally (run schema.sql to sync with Supabase).");
                        } else {
                          flash(true, "Programme Guide updated live across Home, Live, and About.");
                        }
                      } catch {
                        flash(false, "Network error while saving Programme Guide.");
                      } finally {
                        setGuideSaving(false);
                      }
                    }}
                  >
                    {guideSaving ? <Loader2 size={13} className="spin-icon" /> : <Save size={13} />}
                    {guideSaving ? "Saving..." : "Save Programme Guide"}
                  </button>
                </div>
              </div>

              {guideSyncNotice && (
                <div className="notice notice-error" style={{ fontSize: "0.84rem" }}>
                  {guideSyncNotice}
                </div>
              )}

              <section className="glass admin-panel" style={{ gap: "1rem" }}>
                {guideItems.length === 0 ? (
                  <p className="admin-empty">No shows in the Programme Guide yet. Click Add Show to start.</p>
                ) : (
                  <div className="admin-guide-editor-list">
                    {guideItems.map((slot, idx) => (
                      <div key={slot.id} className="admin-guide-row">
                        <div className="admin-guide-fields">
                          <div className="field" style={{ marginBottom: 0 }}>
                            <label htmlFor={`guide-day-${slot.id}`}>Day</label>
                            <select
                              id={`guide-day-${slot.id}`}
                              value={slot.day}
                              onChange={(e) => {
                                const val = e.target.value;
                                setGuideItems((prev) =>
                                  prev.map((s) => (s.id === slot.id ? { ...s, day: val } : s)),
                                );
                              }}
                            >
                              {GUIDE_DAYS.map((day) => (
                                <option key={day} value={day}>
                                  {day}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="field" style={{ marginBottom: 0 }}>
                            <label htmlFor={`guide-show-${slot.id}`}>Show Title</label>
                            <input
                              id={`guide-show-${slot.id}`}
                              maxLength={80}
                              value={slot.show}
                              onChange={(e) => {
                                const val = e.target.value;
                                setGuideItems((prev) =>
                                  prev.map((s) => (s.id === slot.id ? { ...s, show: val } : s)),
                                );
                              }}
                              placeholder="e.g. Man Day Monday"
                            />
                          </div>

                          <div className="field" style={{ marginBottom: 0 }}>
                            <label htmlFor={`guide-time-${slot.id}`}>Time / Note (Optional)</label>
                            <input
                              id={`guide-time-${slot.id}`}
                              maxLength={60}
                              value={slot.time}
                              onChange={(e) => {
                                const val = e.target.value;
                                setGuideItems((prev) =>
                                  prev.map((s) => (s.id === slot.id ? { ...s, time: val } : s)),
                                );
                              }}
                              placeholder="e.g. 8:00 PM EAT"
                            />
                          </div>

                          <div className="field" style={{ marginBottom: 0 }}>
                            <label htmlFor={`guide-fmt-${slot.id}`}>Format</label>
                            <select
                              id={`guide-fmt-${slot.id}`}
                              value={slot.format}
                              onChange={(e) => {
                                const val = e.target.value === "recorded" ? "recorded" : "live";
                                setGuideItems((prev) =>
                                  prev.map((s) => (s.id === slot.id ? { ...s, format: val } : s)),
                                );
                              }}
                            >
                              <option value="live">YouTube Live</option>
                              <option value="recorded">Pre-Recorded</option>
                            </select>
                          </div>
                        </div>

                        <div className="admin-guide-bottom">
                          <div className="field" style={{ marginBottom: 0, flex: "1 1 280px" }}>
                            <label htmlFor={`guide-link-${slot.id}`}>
                              {slot.format === "recorded"
                                ? "Watch Link / YouTube Video ID (for Watch button)"
                                : "Replay Link / YouTube Video ID (Optional)"}
                            </label>
                            <input
                              id={`guide-link-${slot.id}`}
                              maxLength={500}
                              value={slot.linkUrl ?? ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setGuideItems((prev) =>
                                  prev.map((s) => (s.id === slot.id ? { ...s, linkUrl: val } : s)),
                                );
                              }}
                              placeholder={
                                slot.format === "recorded"
                                  ? "e.g. dQw4w9WgXcQ, /episodes/..., or https://youtube.com/..."
                                  : "Optional replay link or /episodes"
                              }
                            />
                          </div>

                          <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                            <button
                              type="button"
                              className="btn btn-glass btn-sm"
                              disabled={idx === 0}
                              title="Move up"
                              aria-label="Move show up"
                              onClick={() =>
                                setGuideItems((prev) => {
                                  if (idx === 0) return prev;
                                  const next = [...prev];
                                  [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                  return next;
                                })
                              }
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-glass btn-sm"
                              disabled={idx === guideItems.length - 1}
                              title="Move down"
                              aria-label="Move show down"
                              onClick={() =>
                                setGuideItems((prev) => {
                                  if (idx >= prev.length - 1) return prev;
                                  const next = [...prev];
                                  [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                                  return next;
                                })
                              }
                            >
                              <ArrowDown size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-glass btn-sm"
                              disabled={guideItems.length <= 1}
                              title="Remove show"
                              aria-label="Remove show"
                              onClick={() =>
                                setGuideItems((prev) => prev.filter((s) => s.id !== slot.id))
                              }
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== TEAM ADMINS BY EMAIL ===================== */}
          {tab === "admins" && (
            <div className="admin-section-stack">
              <div className="admin-panel-head">
                <div>
                  <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Admin Accounts</h2>
                  <p className="admin-muted">
                    Grant Admin Panel access to any team member by email. When they sign in with Google or Email on Account, they automatically see the Admin Panel option — regular users never see it.
                  </p>
                </div>
              </div>

              <section className="glass admin-panel" style={{ gap: "1rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <UserPlus size={16} color="#86efac" />
                  <h3 style={{ color: "var(--white)", fontSize: "1.25rem" }}>Add Admin by Email</h3>
                </div>

                <form
                  className="grid-2"
                  style={{ gap: "0.75rem", alignItems: "end" }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!session?.access_token) return;
                    setSaving(true);
                    try {
                      const res = await fetch("/api/admin/admins", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                          Authorization: `Bearer ${session.access_token}`,
                        },
                        body: JSON.stringify({
                          email: newAdminEmail,
                          note: newAdminNote,
                        }),
                      });
                      const data = await res.json().catch(() => ({}));
                      if (!res.ok) {
                        flash(false, data.error ?? "Could not add admin email.");
                        return;
                      }
                      setManagedAdmins(Array.isArray(data.admins) ? data.admins : []);
                      setNewAdminEmail("");
                      setNewAdminNote("");
                      flash(true, "Admin access granted. They will see 'Admin Panel' when signed in.");
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="new-admin-email">User Email Address</label>
                    <input
                      id="new-admin-email"
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="team@gmail.com"
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="new-admin-note">Role / Label (Optional)</label>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <input
                        id="new-admin-note"
                        maxLength={120}
                        value={newAdminNote}
                        onChange={(e) => setNewAdminNote(e.target.value)}
                        placeholder="Studio Manager / Co-Host"
                      />
                      <button type="submit" className="btn btn-primary btn-sm" disabled={saving} style={{ flexShrink: 0 }}>
                        <Plus size={13} /> Make Admin
                      </button>
                    </div>
                  </div>
                </form>
              </section>

              <section className="glass admin-panel" style={{ gap: "1rem" }}>
                <h3 style={{ color: "var(--white)", fontSize: "1.25rem" }}>
                  Authorized Admins ({managedAdmins.length})
                </h3>
                {managedAdmins.length === 0 ? (
                  <p className="admin-empty">Loading admin list...</p>
                ) : (
                  <div className="admin-media-list">
                    {managedAdmins.map((adm) => (
                      <div key={adm.email} className="admin-media-row">
                        <div className="admin-row-main">
                          <p className="admin-row-title">
                            {adm.email}{" "}
                            {adm.isSelf && (
                              <span className="account-badge account-badge-pod mono" style={{ marginLeft: "0.45rem" }}>
                                You
                              </span>
                            )}
                          </p>
                          <p className="mono admin-row-sub">
                            {adm.note ? `${adm.note} · ` : ""}
                            {adm.source === "profile"
                              ? "Active Account"
                              : adm.source === "both"
                                ? "Active Account + Email Invite"
                                : "Invited Email (unlocks on sign-in)"}
                          </p>
                        </div>
                        <div className="admin-row-actions">
                          <button
                            type="button"
                            className="btn btn-glass btn-sm"
                            disabled={saving || adm.isSelf}
                            title={adm.isSelf ? "You cannot remove your own active session" : `Remove admin access for ${adm.email}`}
                            onClick={async () => {
                              if (!session?.access_token) return;
                              setSaving(true);
                              try {
                                const res = await fetch("/api/admin/admins", {
                                  method: "DELETE",
                                  headers: {
                                    "Content-Type": "application/json",
                                    Authorization: `Bearer ${session.access_token}`,
                                  },
                                  body: JSON.stringify({ email: adm.email }),
                                });
                                const data = await res.json().catch(() => ({}));
                                if (!res.ok) {
                                  flash(false, data.error ?? "Could not remove admin.");
                                  return;
                                }
                                setManagedAdmins(Array.isArray(data.admins) ? data.admins : []);
                                flash(true, `Removed admin access for ${adm.email}.`);
                              } finally {
                                setSaving(false);
                              }
                            }}
                          >
                            <Trash2 size={12} /> Remove
                          </button>
                        </div>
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
