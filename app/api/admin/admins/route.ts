import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient, requireAdminCaller } from "@/lib/supabase-auth-server";
import { readAdminEmailsStore, writeAdminEmailsStore } from "@/lib/admin-emails-store";
import { isEmail, sanitizeText } from "@/lib/validation";

export const dynamic = "force-dynamic";

export interface ManagedAdminRecord {
  email: string;
  note: string;
  source: "profile" | "invite" | "both";
  addedAt: string;
  isSelf: boolean;
}

async function buildAdminList(
  callerEmail: string,
  authed: SupabaseClient,
): Promise<ManagedAdminRecord[]> {
  const byEmail = new Map<string, ManagedAdminRecord>();
  const service = createServiceRoleClient();
  const dbClient = service ?? authed;

  // 1. Local email store
  const store = await readAdminEmailsStore();
  for (const entry of store.admins) {
    const key = entry.email.trim().toLowerCase();
    if (!key) continue;
    byEmail.set(key, {
      email: key,
      note: entry.note || "",
      source: "invite",
      addedAt: entry.addedAt,
      isSelf: key === callerEmail,
    });
  }

  // 2. Supabase admin_emails table (if migrated)
  try {
    const { data, error } = await dbClient
      .from("admin_emails")
      .select("email, note, created_at")
      .order("created_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      for (const row of data as Array<{ email?: string; note?: string; created_at?: string }>) {
        const key = (row.email ?? "").trim().toLowerCase();
        if (!key) continue;
        const prev = byEmail.get(key);
        byEmail.set(key, {
          email: key,
          note: row.note || prev?.note || "",
          source: "invite",
          addedAt: row.created_at || prev?.addedAt || new Date().toISOString(),
          isSelf: key === callerEmail,
        });
      }
    }
  } catch {
    // admin_emails table optional before SQL migration
  }

  // 3. Active admin profiles in Supabase
  try {
    const { data, error } = await dbClient
      .from("profiles")
      .select("id, email, full_name, role, created_at")
      .eq("role", "admin");
    if (!error && Array.isArray(data)) {
      for (const row of data as Array<{
        id?: string;
        email?: string | null;
        full_name?: string | null;
        created_at?: string;
      }>) {
        const key = (row.email ?? "").trim().toLowerCase();
        if (!key) continue;
        const prev = byEmail.get(key);
        byEmail.set(key, {
          email: key,
          note: prev?.note || row.full_name || "Admin Account",
          source: prev ? "both" : "profile",
          addedAt: prev?.addedAt || row.created_at || new Date().toISOString(),
          isSelf: key === callerEmail,
        });
      }
    }
  } catch {
    // email column optional before SQL migration
  }

  // Always ensure caller themselves is visible even if their profile row had no email column yet
  if (callerEmail && !byEmail.has(callerEmail)) {
    byEmail.set(callerEmail, {
      email: callerEmail,
      note: "Current Session",
      source: "profile",
      addedAt: new Date().toISOString(),
      isSelf: true,
    });
  }

  return Array.from(byEmail.values()).sort((a, b) => {
    if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
    return b.addedAt.localeCompare(a.addedAt);
  });
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminCaller(req);
  if (!auth.ok) return auth.res;

  const callerEmail = (auth.caller.user.email ?? "").trim().toLowerCase();
  const admins = await buildAdminList(callerEmail, auth.caller.authed);
  return NextResponse.json(
    { admins },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminCaller(req);
  if (!auth.ok) return auth.res;

  const body = (await req.json().catch(() => null)) as {
    email?: unknown;
    note?: unknown;
  } | null;

  if (!body || !isEmail(body.email)) {
    return NextResponse.json(
      { error: "Enter a valid email address for the new admin." },
      { status: 400 },
    );
  }

  const targetEmail = String(body.email).trim().toLowerCase().slice(0, 254);
  const note = sanitizeText(typeof body.note === "string" ? body.note : "", 120);
  const callerEmail = (auth.caller.user.email ?? "").trim().toLowerCase();

  // 1. Persist in server allowlist immediately
  const store = await readAdminEmailsStore();
  const existingIdx = store.admins.findIndex((a) => a.email.trim().toLowerCase() === targetEmail);
  const entry = {
    email: targetEmail,
    note: note || undefined,
    addedBy: callerEmail || auth.caller.user.id,
    addedAt: new Date().toISOString(),
  };
  if (existingIdx >= 0) {
    store.admins[existingIdx] = entry;
  } else {
    store.admins.unshift(entry);
  }
  await writeAdminEmailsStore(store);

  // 2. Sync to Supabase admin_emails + promote existing profile row if present
  const dbClient = createServiceRoleClient() ?? auth.caller.authed;
  try {
    await dbClient.from("admin_emails").upsert(
      {
        email: targetEmail,
        note: note || "",
        added_by: auth.caller.user.id,
      },
      { onConflict: "email" },
    );
  } catch {
    // Table optional until schema.sql is executed
  }

  try {
    await dbClient
      .from("profiles")
      .update({ role: "admin" })
      .ilike("email", targetEmail);
  } catch {
    // Ignore if profile doesn't exist yet or column not migrated
  }

  const admins = await buildAdminList(callerEmail, auth.caller.authed);
  return NextResponse.json({ ok: true, admins });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminCaller(req);
  if (!auth.ok) return auth.res;

  const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
  const targetEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!targetEmail) {
    return NextResponse.json({ error: "Missing email address." }, { status: 400 });
  }

  const callerEmail = (auth.caller.user.email ?? "").trim().toLowerCase();
  if (targetEmail === callerEmail) {
    return NextResponse.json(
      { error: "You cannot remove admin access from your own currently signed-in account." },
      { status: 400 },
    );
  }

  const store = await readAdminEmailsStore();
  store.admins = store.admins.filter((a) => a.email.trim().toLowerCase() !== targetEmail);
  await writeAdminEmailsStore(store);

  const dbClient = createServiceRoleClient() ?? auth.caller.authed;
  try {
    await dbClient.from("admin_emails").delete().ilike("email", targetEmail);
  } catch {
    // Ignore if not migrated yet
  }

  try {
    await dbClient
      .from("profiles")
      .update({ role: "fan" })
      .ilike("email", targetEmail);
  } catch {
    // Ignore if not migrated yet
  }

  const admins = await buildAdminList(callerEmail, auth.caller.authed);
  return NextResponse.json({ ok: true, admins });
}
