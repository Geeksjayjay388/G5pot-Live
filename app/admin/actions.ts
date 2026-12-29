"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, type AdminUser } from "@/lib/admin-auth";
import { getSupabaseServer } from "@/lib/supabase";
import { isEmail, sanitizeText } from "@/lib/validation";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Every action re-verifies the admin session server-side BEFORE the
 * service-role client is touched. Service role bypasses RLS, so this
 * check is the gate — never call these from client-trusted code paths.
 */
async function adminDb(): Promise<{ admin: AdminUser; db: SupabaseClient }> {
  const admin = await requireAdmin();
  const db = getSupabaseServer();
  if (!db) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");
  return { admin, db };
}

async function audit(db: SupabaseClient, admin: AdminUser, action: string, detail: object) {
  try {
    await db.from("audit_logs").insert({ actor: admin.id, action, detail });
  } catch { /* audit is best-effort */ }
}

function str(form: FormData, key: string, max: number): string {
  const v = form.get(key);
  return typeof v === "string" ? sanitizeText(v, max) : "";
}
function optDate(form: FormData, key: string): string | null {
  const v = str(form, key, 40);
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
function refresh() {
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/episodes");
  revalidatePath("/events");
  revalidatePath("/shop");
}

/* ---------- Episodes ---------- */
export async function saveEpisode(form: FormData) {
  const { admin, db } = await adminDb();
  const id = str(form, "id", 64);
  const title = str(form, "title", 300);
  if (!id || !title) throw new Error("Episode id and title are required");
  const row = {
    id,
    title,
    published_at: optDate(form, "published_at"),
    thumbnail: str(form, "thumbnail", 500) || null,
    url: str(form, "url", 500) || `https://www.youtube.com/watch?v=${id}`,
  };
  const { error } = await db.from("episodes").upsert(row);
  if (error) throw new Error(error.message);
  await audit(db, admin, "episode.save", { id });
  refresh();
}
export async function deleteEpisode(form: FormData) {
  const { admin, db } = await adminDb();
  const id = str(form, "id", 64);
  if (!id) return;
  const { error } = await db.from("episodes").delete().eq("id", id);
  if (error) throw new Error(error.message);
  await audit(db, admin, "episode.delete", { id });
  refresh();
}

/* ---------- Events ---------- */
export async function saveEvent(form: FormData) {
  const { admin, db } = await adminDb();
  const id = str(form, "id", 64);
  const title = str(form, "title", 200);
  if (!title) throw new Error("Event title is required");
  const status = str(form, "status", 20) === "past" ? "past" : "upcoming";
  const row = {
    title,
    starts_at: optDate(form, "starts_at"),
    venue: str(form, "venue", 200) || null,
    status,
  };
  const q = id
    ? db.from("events").update(row).eq("id", id)
    : db.from("events").insert(row);
  const { error } = await q;
  if (error) throw new Error(error.message);
  await audit(db, admin, "event.save", { id: id || null, title });
  refresh();
}
export async function deleteEvent(form: FormData) {
  const { admin, db } = await adminDb();
  const id = str(form, "id", 64);
  if (!id) return;
  const { error } = await db.from("events").delete().eq("id", id);
  if (error) throw new Error(error.message);
  await audit(db, admin, "event.delete", { id });
  refresh();
}

/* ---------- Products ---------- */
export async function saveProduct(form: FormData) {
  const { admin, db } = await adminDb();
  const id = str(form, "id", 64);
  const name = str(form, "name", 200);
  const price = Number(form.get("price_kes"));
  if (!name) throw new Error("Product name is required");
  if (!Number.isInteger(price) || price < 0 || price > 10_000_000) {
    throw new Error("Price must be a whole KES amount");
  }
  const sizes = str(form, "sizes", 200)
    .split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12);
  const row = { name, price_kes: price, sizes, active: form.get("active") === "on" };
  const q = id
    ? db.from("products").update(row).eq("id", id)
    : db.from("products").insert(row);
  const { error } = await q;
  if (error) throw new Error(error.message);
  await audit(db, admin, "product.save", { id: id || null, name });
  refresh();
}
export async function deleteProduct(form: FormData) {
  const { admin, db } = await adminDb();
  const id = str(form, "id", 64);
  if (!id) return;
  const { error } = await db.from("products").delete().eq("id", id);
  if (error) throw new Error(error.message);
  await audit(db, admin, "product.delete", { id });
  refresh();
}

/* ---------- Inbox / RSVPs / Chat moderation ---------- */
async function deleteRow(table: string, form: FormData, action: string) {
  const { admin, db } = await adminDb();
  const id = str(form, "id", 64);
  if (!id) return;
  const { error } = await db.from(table).delete().eq("id", id);
  if (error) throw new Error(error.message);
  await audit(db, admin, action, { id });
  refresh();
}
export async function deleteMessage(form: FormData) {
  return deleteRow("messages", form, "message.delete");
}
export async function deleteRsvp(form: FormData) {
  return deleteRow("rsvps", form, "rsvp.delete");
}
export async function deleteChatMessage(form: FormData) {
  return deleteRow("chat_messages", form, "chat.delete");
}

/** Promote another signed-up user to admin by email (profiles.role). */
export async function promoteAdmin(form: FormData) {
  const { admin, db } = await adminDb();
  const email = str(form, "email", 254).toLowerCase();
  if (!isEmail(email)) throw new Error("Enter a valid email");
  const { data, error } = await db
    .from("profiles")
    .update({ role: "admin" })
    .eq("email", email)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) {
    throw new Error("No profile for that email yet — they must sign in once first, or add them to ADMIN_EMAILS.");
  }
  await audit(db, admin, "admin.promote", { email });
  refresh();
}
