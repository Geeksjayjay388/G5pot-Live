import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { requireAuthenticatedCaller } from "@/lib/supabase-auth-server";
import { isEmailInPodList, readOrdersStore, writeOrdersStore, type StoredOrder } from "@/lib/orders-store";
import { sanitizeText } from "@/lib/validation";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import type { CartItem, OrderStatus, PaymentMethod } from "@/lib/types";

interface IncomingItem {
  productId?: unknown;
  size?: unknown;
  qty?: unknown;
}

function generateReceiptNo(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `G5-${year}-${suffix}`;
}

export async function POST(req: NextRequest) {
  if (!rateLimit(clientKey(req, "orders"), 10, 60_000)) {
    return NextResponse.json(
      { error: "Too many order attempts. Please wait a minute." },
      { status: 429 },
    );
  }

  const auth = await requireAuthenticatedCaller(req);
  if (!auth.ok) return auth.res;

  const { user, authed } = auth.caller;
  const userEmail = (user.email ?? "").trim().toLowerCase();

  const body = (await req.json().catch(() => null)) as {
    customerName?: unknown;
    phone?: unknown;
    email?: unknown;
    deliveryNote?: unknown;
    paymentMethod?: unknown;
    paymentReference?: unknown;
    items?: unknown;
  } | null;

  if (!body || !Array.isArray(body.items) || body.items.length === 0 || body.items.length > 40) {
    return NextResponse.json(
      { error: "Your shopping bag is empty or invalid." },
      { status: 400 },
    );
  }

  const customerName = sanitizeText(
    typeof body.customerName === "string" ? body.customerName : "",
    100,
  );
  const phone = sanitizeText(typeof body.phone === "string" ? body.phone : "", 24);
  const contactEmail = sanitizeText(
    typeof body.email === "string" && body.email.trim() ? body.email : userEmail,
    254,
  ).toLowerCase();
  const deliveryNote = sanitizeText(
    typeof body.deliveryNote === "string" ? body.deliveryNote : "",
    180,
  );

  if (!customerName) {
    return NextResponse.json({ error: "Enter your full name for the receipt." }, { status: 400 });
  }
  if (phone.length < 7) {
    return NextResponse.json(
      { error: "Enter a valid phone / M-Pesa number." },
      { status: 400 },
    );
  }

  const paymentMethod: PaymentMethod =
    body.paymentMethod === "pay_on_delivery" ? "pay_on_delivery" : "payment_first";
  const paymentReference = sanitizeText(
    typeof body.paymentReference === "string" ? body.paymentReference : "",
    64,
  ).toUpperCase();

  const store = await readOrdersStore();

  // Check server-side Pay-on-Delivery eligibility
  let dbPodAllowed = false;
  try {
    const { data, error } = await authed
      .from("profiles")
      .select("allow_pay_on_delivery")
      .eq("id", user.id)
      .maybeSingle();
    if (!error && data && Boolean((data as { allow_pay_on_delivery?: boolean }).allow_pay_on_delivery)) {
      dbPodAllowed = true;
    }
  } catch {
    // Column not yet added in Supabase; fall back to orders-store allowlist
  }

  const canPayOnDelivery = dbPodAllowed || isEmailInPodList(store, userEmail);

  if (paymentMethod === "pay_on_delivery" && !canPayOnDelivery) {
    return NextResponse.json(
      {
        error:
          "Pay on Delivery is only enabled for approved customer accounts. Please select Payment First and enter your M-Pesa payment code.",
      },
      { status: 403 },
    );
  }

  if (paymentMethod === "payment_first" && paymentReference.length < 4) {
    return NextResponse.json(
      {
        error:
          "Payment First is required: enter your M-Pesa / transfer confirmation reference code (at least 4 characters).",
      },
      { status: 400 },
    );
  }

  // Authoritative product & pricing lookup from Supabase
  const { data: dbProducts, error: prodErr } = await authed
    .from("products")
    .select("id, name, price_kes, sizes, active")
    .eq("active", true);

  if (prodErr || !Array.isArray(dbProducts)) {
    return NextResponse.json(
      { error: "Could not verify product prices right now. Please try again." },
      { status: 500 },
    );
  }

  const productMap = new Map<
    string,
    { id: string; name: string; price_kes: number; sizes: string[] }
  >();
  for (const row of dbProducts) {
    productMap.set(String(row.id), {
      id: String(row.id),
      name: String(row.name ?? ""),
      price_kes: Number(row.price_kes) || 0,
      sizes: Array.isArray(row.sizes) ? (row.sizes as string[]) : ["One Size"],
    });
  }

  const verifiedItems: CartItem[] = [];
  for (const rawItem of body.items as IncomingItem[]) {
    const productId = typeof rawItem.productId === "string" ? rawItem.productId.trim() : "";
    const product = productMap.get(productId);
    if (!product) {
      return NextResponse.json(
        { error: "One or more items in your bag are no longer available." },
        { status: 400 },
      );
    }
    const qtyNum = Number(rawItem.qty);
    const qty = Number.isFinite(qtyNum) ? Math.min(99, Math.max(1, Math.floor(qtyNum))) : 1;
    const rawSize = typeof rawItem.size === "string" ? rawItem.size.trim() : "";
    const validSizes = product.sizes.length > 0 ? product.sizes : ["One Size"];
    const size = validSizes.includes(rawSize) ? rawSize : validSizes[0];

    verifiedItems.push({
      productId: product.id,
      name: product.name,
      size,
      qty,
      priceKes: product.price_kes,
    });
  }

  const totalKes = verifiedItems.reduce((sum, i) => sum + i.qty * i.priceKes, 0);
  const receiptNo = generateReceiptNo();
  const createdAt = new Date().toISOString();
  const paymentStatus: OrderStatus =
    paymentMethod === "pay_on_delivery" ? "pay_on_delivery" : "awaiting_verification";

  const order: StoredOrder = {
    id: crypto.randomUUID(),
    receiptNo,
    userId: user.id,
    userEmail,
    customerName,
    phone,
    email: contactEmail,
    deliveryNote,
    items: verifiedItems,
    totalKes,
    paymentMethod,
    paymentReference: paymentMethod === "payment_first" ? paymentReference : "PAY-ON-DELIVERY",
    paymentStatus,
    createdAt,
  };

  store.orders.unshift(order);
  await writeOrdersStore(store);

  // Best-effort sync into Supabase `public.orders` table if columns/policies allow
  try {
    await authed.from("orders").insert({
      user_id: user.id,
      total_kes: totalKes,
      status: paymentMethod === "pay_on_delivery" ? "pending" : "pending",
      aggregator_ref: receiptNo,
    });
  } catch {
    // Ignore if optional RLS or extra columns differ
  }

  return NextResponse.json({
    ok: true,
    receipt: {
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
    },
  });
}
