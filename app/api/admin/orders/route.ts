import { NextRequest, NextResponse } from "next/server";
import { requireAdminCaller } from "@/lib/supabase-auth-server";
import { readOrdersStore, writeOrdersStore } from "@/lib/orders-store";
import { isEmail, sanitizeText } from "@/lib/validation";
import type { OrderStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES: OrderStatus[] = [
  "awaiting_verification",
  "paid",
  "pay_on_delivery",
  "dispatched",
  "cancelled",
];

export async function GET(req: NextRequest) {
  const auth = await requireAdminCaller(req);
  if (!auth.ok) return auth.res;

  const store = await readOrdersStore();
  let profilesList: Array<{ id: string; email?: string | null; full_name?: string | null; role?: string; allow_pay_on_delivery?: boolean }> = [];

  try {
    const { data, error } = await auth.caller.authed
      .from("profiles")
      .select("id, email, full_name, role, allow_pay_on_delivery")
      .order("created_at", { ascending: false })
      .limit(200);
    if (!error && Array.isArray(data)) {
      profilesList = data as typeof profilesList;
    }
  } catch {
    // Profile optional columns not migrated yet
  }

  return NextResponse.json(
    {
      orders: store.orders,
      podUsers: store.podUsers,
      profiles: profilesList,
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminCaller(req);
  if (!auth.ok) return auth.res;

  const body = (await req.json().catch(() => null)) as {
    email?: unknown;
    name?: unknown;
    note?: unknown;
  } | null;

  if (!body || !isEmail(body.email)) {
    return NextResponse.json(
      { error: "Enter a valid customer email address to enable Pay on Delivery." },
      { status: 400 },
    );
  }

  const email = String(body.email).trim().toLowerCase().slice(0, 254);
  const name = sanitizeText(typeof body.name === "string" ? body.name : "", 100);
  const note = sanitizeText(typeof body.note === "string" ? body.note : "", 160);

  const store = await readOrdersStore();
  const existingIdx = store.podUsers.findIndex((u) => u.email.toLowerCase() === email);
  const entry = {
    email,
    name: name || undefined,
    note: note || undefined,
    addedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    store.podUsers[existingIdx] = entry;
  } else {
    store.podUsers.unshift(entry);
  }
  await writeOrdersStore(store);

  // Sync allow_pay_on_delivery column in Supabase profiles if present
  try {
    await auth.caller.authed
      .from("profiles")
      .update({ allow_pay_on_delivery: true })
      .eq("email", email);
  } catch {
    // Column optional until SQL migration runs
  }

  return NextResponse.json({ ok: true, podUsers: store.podUsers });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminCaller(req);
  if (!auth.ok) return auth.res;

  const body = (await req.json().catch(() => null)) as {
    orderId?: unknown;
    paymentStatus?: unknown;
  } | null;

  const orderId = typeof body?.orderId === "string" ? body.orderId.trim() : "";
  const paymentStatus = body?.paymentStatus as OrderStatus;

  if (!orderId || !ALLOWED_STATUSES.includes(paymentStatus)) {
    return NextResponse.json({ error: "Invalid order status update." }, { status: 400 });
  }

  const store = await readOrdersStore();
  const target = store.orders.find((o) => o.id === orderId);
  if (!target) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  target.paymentStatus = paymentStatus;
  await writeOrdersStore(store);

  return NextResponse.json({ ok: true, order: target });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminCaller(req);
  if (!auth.ok) return auth.res;

  const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email) {
    return NextResponse.json({ error: "Missing email address." }, { status: 400 });
  }

  const store = await readOrdersStore();
  store.podUsers = store.podUsers.filter((u) => u.email.toLowerCase() !== email);
  await writeOrdersStore(store);

  try {
    await auth.caller.authed
      .from("profiles")
      .update({ allow_pay_on_delivery: false })
      .eq("email", email);
  } catch {
    // Column optional until SQL migration runs
  }

  return NextResponse.json({ ok: true, podUsers: store.podUsers });
}
