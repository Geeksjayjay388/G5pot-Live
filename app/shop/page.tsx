"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Check,
  Receipt,
  X,
  ArrowRight,
  Truck,
  Image as ImageIcon,
  Lock,
  ShieldCheck,
  CreditCard,
  Loader2,
  User as UserIcon,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseBrowser } from "@/lib/supabase";
import {
  CART_STORAGE_KEY,
  savePendingReceipt,
} from "@/lib/order-receipt";
import type { CartItem, PaymentMethod, Product } from "@/lib/types";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/MotionPrimitives";
import GoogleSignInButton from "@/components/GoogleSignInButton";

export default function ShopPage() {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const supabase = useMemo(() => getSupabaseBrowser(), []);

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const [addedId, setAddedId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  // Authenticated customer & payment rules
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [canPayOnDelivery, setCanPayOnDelivery] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("payment_first");
  const [paymentReference, setPaymentReference] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Checkout details
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [checkoutError, setCheckoutError] = useState("");

  const syncAccountAccess = useCallback(async (activeSession: Session | null) => {
    if (!activeSession?.access_token) {
      setCanPayOnDelivery(false);
      setPaymentMethod("payment_first");
      return;
    }

    const metaName =
      (typeof activeSession.user?.user_metadata?.full_name === "string" &&
        activeSession.user.user_metadata.full_name) ||
      (typeof activeSession.user?.user_metadata?.name === "string" &&
        activeSession.user.user_metadata.name) ||
      "";
    const userMail = activeSession.user?.email ?? "";
    if (metaName) setCustomerName((prev) => prev || metaName);
    if (userMail) setEmail((prev) => prev || userMail);

    try {
      const res = await fetch("/api/account/access", {
        headers: { Authorization: `Bearer ${activeSession.access_token}` },
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const allowed = Boolean(data.canPayOnDelivery);
        setCanPayOnDelivery(allowed);
        if (!allowed) setPaymentMethod("payment_first");
      }
    } catch {
      setCanPayOnDelivery(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setAuthReady(true);
      void syncAccountAccess(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, nextSess) => {
      setSession(nextSess);
      void syncAccountAccess(nextSess);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase, syncAccountAccess]);

  // Hydrate persisted cart + open drawer if ?bag=1
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCart(parsed);
      }
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        if (params.get("bag") === "1") {
          setCartOpen(true);
        }
      }
    } catch {
      // Ignore storage access errors
    } finally {
      setCartHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage access errors
    }
  }, [cart, cartHydrated]);

  // Close drawer with Escape
  useEffect(() => {
    if (!cartOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCartOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [cartOpen]);

  // Load products (supports image_url & description with fallback if SQL migration hasn't run yet)
  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setLoadingProducts(false);
      return;
    }
    let active = true;
    async function loadProducts() {
      if (!supabase) return;
      const [res, metaRes] = await Promise.all([
        supabase
          .from("products")
          .select("id, name, description, price_kes, sizes, active, image_url")
          .eq("active", true)
          .order("created_at", { ascending: false }),
        fetch("/api/catalog-meta", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : { products: {} }))
          .catch(() => ({ products: {} })),
      ]);

      const metaProducts = (metaRes?.products ?? {}) as Record<
        string,
        { imageUrl?: string | null; description?: string }
      >;

      let rows = res.data as Record<string, unknown>[] | null;
      let queryErr = res.error;

      if (queryErr && (queryErr.message.includes("image_url") || queryErr.message.includes("description"))) {
        const cols = ["id", "name", "price_kes", "sizes", "active"];
        if (!queryErr.message.includes("image_url")) cols.push("image_url");
        if (!queryErr.message.includes("description")) cols.push("description");

        const fb1 = await supabase
          .from("products")
          .select(cols.join(", "))
          .eq("active", true)
          .order("created_at", { ascending: false });
        rows = fb1.data as Record<string, unknown>[] | null;
        queryErr = fb1.error;

        if (queryErr && (queryErr.message.includes("image_url") || queryErr.message.includes("description"))) {
          const fb2 = await supabase
            .from("products")
            .select("id, name, price_kes, sizes, active")
            .eq("active", true)
            .order("created_at", { ascending: false });
          rows = fb2.data as Record<string, unknown>[] | null;
          queryErr = fb2.error;
        }
      }

      if (!active) return;
      if (!queryErr && Array.isArray(rows)) {
        const mapped: Product[] = rows.map((row) => {
          const id = String(row.id);
          const meta = metaProducts[id];
          const dbImg =
            typeof row.image_url === "string" && row.image_url.trim()
              ? row.image_url.trim()
              : undefined;
          const metaImg =
            typeof meta?.imageUrl === "string" && meta.imageUrl.trim()
              ? meta.imageUrl.trim()
              : undefined;
          const dbDesc =
            typeof row.description === "string" && row.description.trim()
              ? row.description.trim()
              : undefined;
          const metaDesc =
            typeof meta?.description === "string" && meta.description.trim()
              ? meta.description.trim()
              : undefined;

          return {
            id,
            name: String(row.name ?? ""),
            description: dbDesc || metaDesc,
            priceKes: Number(row.price_kes) || 0,
            sizes:
              Array.isArray(row.sizes) && row.sizes.length > 0
                ? (row.sizes as string[])
                : ["One Size"],
            image: dbImg || metaImg,
          };
        });
        setProducts(mapped);
      }
      setLoadingProducts(false);
    }
    loadProducts();
    return () => {
      active = false;
    };
  }, []);

  function add(productId: string) {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    const size = sizes[productId] ?? p.sizes[0];

    setCart((c) => {
      const found = c.find((i) => i.productId === productId && i.size === size);
      if (found) return c.map((i) => (i === found ? { ...i, qty: i.qty + 1 } : i));
      return [
        ...c,
        {
          productId,
          name: p.name,
          size,
          qty: 1,
          priceKes: p.priceKes,
          image: p.image,
        },
      ];
    });
    setAddedId(productId);
    setTimeout(() => setAddedId((curr) => (curr === productId ? null : curr)), 1400);
  }

  function updateQty(productId: string, size: string, delta: number) {
    setCart((c) =>
      c
        .map((i) =>
          i.productId === productId && i.size === size ? { ...i, qty: i.qty + delta } : i,
        )
        .filter((i) => i.qty > 0),
    );
  }

  function removeItem(productId: string, size: string) {
    setCart((c) => c.filter((i) => !(i.productId === productId && i.size === size)));
  }

  function clearCart() {
    setCart([]);
  }

  async function completeOrder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session?.access_token) {
      setCheckoutError("Please sign in with Google or email before placing your order.");
      return;
    }
    if (cart.length === 0) {
      setCheckoutError("Add at least one item before completing your order.");
      return;
    }
    const cleanName = customerName.trim();
    if (!cleanName) {
      setCheckoutError("Enter your name for the receipt.");
      return;
    }
    const cleanPhone = phone.trim();
    if (cleanPhone.length < 7) {
      setCheckoutError("Enter a valid phone / M-Pesa number for your receipt.");
      return;
    }
    const effectiveMethod: PaymentMethod =
      paymentMethod === "pay_on_delivery" && canPayOnDelivery
        ? "pay_on_delivery"
        : "payment_first";

    const cleanRef = paymentReference.trim().toUpperCase();
    if (effectiveMethod === "payment_first" && cleanRef.length < 4) {
      setCheckoutError(
        "Payment First is required: enter your M-Pesa / transfer confirmation code (min 4 characters).",
      );
      return;
    }

    setCheckoutError("");
    setSubmittingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          customerName: cleanName,
          phone: cleanPhone,
          email: email.trim(),
          deliveryNote: deliveryNote.trim(),
          paymentMethod: effectiveMethod,
          paymentReference: cleanRef,
          items: cart.map((i) => ({
            productId: i.productId,
            size: i.size,
            qty: i.qty,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.receipt) {
        setCheckoutError(data.error ?? "Could not complete your order. Please try again.");
        return;
      }

      savePendingReceipt(data.receipt);
      setCartOpen(false);
      setCart([]);
      setPaymentReference("");
      router.push("/shop/receipt");
    } catch {
      setCheckoutError("Network error — could not submit order. Please try again.");
    } finally {
      setSubmittingOrder(false);
    }
  }

  const totalCount = cart.reduce((s, i) => s + i.qty, 0);
  const total = cart.reduce((s, i) => s + i.qty * i.priceKes, 0);

  return (
    <>
      <header className="page-header no-print">
        <div className="shop-header-row">
          <div>
            <p className="eyebrow">06 · G5POT Editions</p>
            <h1>Shop</h1>
            <p className="page-lead">
              Sign in with Google or email to place an order. Standard accounts complete Payment First; Pay on Delivery is enabled for approved accounts.
            </p>
          </div>

          <button
            type="button"
            className={`shop-bag-trigger ${addedId ? "is-pulsing" : ""}`}
            onClick={() => setCartOpen(true)}
            aria-label={`Open shopping bag with ${totalCount} items`}
          >
            <ShoppingBag size={16} />
            <span>Bag</span>
            <span className="shop-bag-count mono">{totalCount}</span>
            {total > 0 && (
              <span className="shop-bag-total">KES {total.toLocaleString()}</span>
            )}
          </button>
        </div>
      </header>

      <div className="no-print">
        {loadingProducts ? (
          <div className="shop-grid" aria-hidden="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="product-card paper-card" style={{ minHeight: 320 }}>
                <div className="ep-skel-block" style={{ aspectRatio: "1 / 1" }} />
                <div style={{ padding: "1rem", display: "grid", gap: "0.65rem" }}>
                  <div className="ep-skel-line" style={{ width: "45%" }} />
                  <div className="ep-skel-line" style={{ width: "80%", height: 20 }} />
                  <div className="ep-skel-line" style={{ width: "55%" }} />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <Reveal>
            <div
              className="paper-card"
              style={{
                borderRadius: "var(--r-xl)",
                padding: "clamp(2rem, 4vw, 3rem)",
                display: "grid",
                gap: "0.65rem",
                textAlign: "center",
                placeItems: "center",
              }}
            >
              <ShoppingBag size={28} color="#0b0b0b" />
              <span className="eyebrow">Official Merch Drop</span>
              <h2 style={{ fontSize: "clamp(1.8rem, 3.6vw, 2.6rem)" }}>
                Fresh Pieces Dropping Soon
              </h2>
              <p style={{ color: "#4b4942", maxWidth: "48ch", fontSize: "0.95rem" }}>
                Real G5POT apparel drops will appear here as soon as they go live in Admin.
              </p>
            </div>
          </Reveal>
        ) : (
          <StaggerGroup className="shop-grid">
            {products.map((p) => {
              const selectedSize = sizes[p.id] ?? p.sizes[0];
              const justAdded = addedId === p.id;
              const productHref = `/shop/${encodeURIComponent(p.id)}`;
              return (
                <StaggerItem key={p.id}>
                  <article className="product-card paper-card">
                    <Link
                      href={productHref}
                      className="product-media product-media-link"
                      aria-label={`View ${p.name} details`}
                    >
                      {p.image ? (
                        <img
                          src={p.image}
                          alt={p.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="product-img"
                        />
                      ) : (
                        <div className="product-media-empty">
                          <ImageIcon size={26} />
                          <span className="mono">No Photo Uploaded</span>
                        </div>
                      )}
                    </Link>

                    <div className="product-body">
                      <div className="product-head-row">
                        <span className="eyebrow">G5POT Apparel</span>
                        <span className="product-price-pill">
                          {p.priceKes > 0 ? `KES ${p.priceKes.toLocaleString()}` : "TBA"}
                        </span>
                      </div>

                      <h3>
                        <Link href={productHref} className="product-title-link">
                          {p.name}
                        </Link>
                      </h3>

                      {p.description && (
                        <p className="product-excerpt">{p.description}</p>
                      )}

                      <Link href={productHref} className="product-details-link">
                        View Description &amp; Specs <ArrowRight size={12} />
                      </Link>

                      <div>
                        <p className="eyebrow" style={{ marginBottom: "0.5rem" }}>
                          Select Size
                        </p>
                        <div className="size-row" role="group" aria-label={`Sizes for ${p.name}`}>
                          {p.sizes.map((s) => (
                            <button
                              key={s}
                              type="button"
                              className={`size-btn ${selectedSize === s ? "active" : ""}`}
                              onClick={() => setSizes({ ...sizes, [p.id]: s })}
                              aria-pressed={selectedSize === s}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="product-cta-row">
                        <motion.button
                          type="button"
                          whileTap={prefersReduced ? undefined : { scale: 0.97 }}
                          className={`btn ${justAdded ? "btn-glass" : "btn-primary"}`}
                          onClick={() => add(p.id)}
                          style={{ flex: 1 }}
                        >
                          {justAdded ? (
                            <>
                              <Check size={14} /> Added
                            </>
                          ) : (
                            <>
                              <ShoppingBag size={14} /> Add to Cart
                            </>
                          )}
                        </motion.button>

                        {totalCount > 0 && justAdded && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => setCartOpen(true)}
                          >
                            View Bag <ArrowRight size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        )}
      </div>

      {/* Inline Shopping Bag & Guest Checkout */}
      <Reveal delay={0.08}>
        <aside className="cart-panel glass-strong no-print" aria-label="Shopping cart">
                <div className="cart-panel-head">
                  <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                    <ShoppingBag size={18} color="#f2f0eb" />
                    <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>
                      Your Bag ({totalCount})
                    </h2>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                    <p
                      className="mono"
                      style={{
                        fontSize: "1rem",
                        color: "var(--white)",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      Total: KES {total.toLocaleString()}
                    </p>
                    {cart.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-glass btn-sm"
                        onClick={clearCart}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {cart.length === 0 ? (
                  <p style={{ color: "var(--grey)", fontSize: "0.92rem" }}>
                    Your bag is empty. Pick a size on any item above and tap Add to Cart.
                  </p>
                ) : (
                  <>
                    <div className="cart-items-list">
                      <AnimatePresence initial={false}>
                        {cart.map((i) => (
                          <motion.div
                            key={`${i.productId}-${i.size}`}
                            className="cart-item-row"
                            layout={!prefersReduced}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: -16 }}
                            transition={{ duration: 0.2 }}
                          >
                            <div className="cart-item-meta">
                              {i.image ? (
                                <img
                                  src={i.image}
                                  alt=""
                                  className="cart-item-thumb"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="cart-item-thumb-empty" aria-hidden="true">
                                  <ShoppingBag size={16} />
                                </div>
                              )}
                              <div style={{ minWidth: 0 }}>
                                <p style={{ color: "var(--white)", fontWeight: 600 }}>{i.name}</p>
                                <p className="mono" style={{ fontSize: "0.74rem", color: "var(--grey)" }}>
                                  Size {i.size} · KES {i.priceKes.toLocaleString()} ea
                                </p>
                              </div>
                            </div>

                            <div className="cart-item-controls">
                              <div className="qty-controls">
                                <button
                                  type="button"
                                  onClick={() => updateQty(i.productId, i.size, -1)}
                                  aria-label="Decrease quantity"
                                >
                                  <Minus size={13} />
                                </button>
                                <span
                                  className="mono"
                                  style={{
                                    minWidth: 22,
                                    textAlign: "center",
                                    fontSize: "0.82rem",
                                    fontVariantNumeric: "tabular-nums",
                                  }}
                                >
                                  {i.qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQty(i.productId, i.size, 1)}
                                  aria-label="Increase quantity"
                                >
                                  <Plus size={13} />
                                </button>
                              </div>
                              <span
                                className="mono cart-line-price"
                                style={{ fontVariantNumeric: "tabular-nums" }}
                              >
                                KES {(i.qty * i.priceKes).toLocaleString()}
                              </span>
                              <button
                                type="button"
                                className="player-icon-btn"
                                onClick={() => removeItem(i.productId, i.size)}
                                aria-label={`Remove ${i.name}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>

                    {!authReady ? (
                      <div style={{ padding: "1rem 0", color: "var(--grey)", fontSize: "0.9rem" }}>
                        Checking account session...
                      </div>
                    ) : !session ? (
                      <div className="checkout-auth-gate">
                        <div>
                          <p className="eyebrow">Account Required · Step 1</p>
                          <h3 style={{ fontSize: "1.45rem", color: "var(--white)", marginTop: "0.25rem" }}>
                            Sign In to Complete Your Order
                          </h3>
                          <p style={{ color: "var(--grey)", fontSize: "0.88rem", marginTop: "0.3rem", lineHeight: 1.55 }}>
                            Sign in with Google or email so we can verify your payment rule (Payment First, or Pay on Delivery for approved accounts) and attach receipts to your account.
                          </p>
                        </div>

                        {checkoutError && (
                          <div className="notice notice-error" role="alert">
                            {checkoutError}
                          </div>
                        )}

                        <div className="checkout-auth-actions">
                          <GoogleSignInButton
                            nextPath="/shop?bag=1"
                            onError={(msg) => setCheckoutError(msg)}
                          />
                          <Link href="/account?next=/shop?bag=1" className="btn btn-glass" style={{ minHeight: 48 }}>
                            <UserIcon size={14} />
                            Use Email / Password
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={completeOrder} className="cart-checkout-form">
                        <div className="checkout-user-strip">
                          <span className="mono" style={{ fontSize: "0.76rem", color: "var(--off)" }}>
                            Signed in: <strong>{session.user.email}</strong>
                          </span>
                          <Link href="/account" className="section-link" style={{ fontSize: "0.74rem" }}>
                            Account
                          </Link>
                        </div>

                        {checkoutError && (
                          <div className="notice notice-error" role="alert">
                            {checkoutError}
                          </div>
                        )}

                        {/* Payment Rule Selection */}
                        <div style={{ display: "grid", gap: "0.6rem" }}>
                          <p className="eyebrow">Payment Option</p>
                          <div className="payment-method-grid">
                            <button
                              type="button"
                              className={`payment-method-card ${paymentMethod === "payment_first" ? "active" : ""}`}
                              onClick={() => setPaymentMethod("payment_first")}
                            >
                              <div className="payment-method-head">
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", fontWeight: 700 }}>
                                  <CreditCard size={15} /> Payment First
                                </span>
                                <span className="payment-tag mono">Required</span>
                              </div>
                              <p>Pay via M-Pesa / transfer first and enter your confirmation code below.</p>
                            </button>

                            {canPayOnDelivery ? (
                              <button
                                type="button"
                                className={`payment-method-card ${paymentMethod === "pay_on_delivery" ? "active" : ""}`}
                                onClick={() => setPaymentMethod("pay_on_delivery")}
                              >
                                <div className="payment-method-head">
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", fontWeight: 700 }}>
                                    <Truck size={15} /> Pay on Delivery
                                  </span>
                                  <span className="payment-tag payment-tag-approved mono">
                                    <ShieldCheck size={11} /> Approved
                                  </span>
                                </div>
                                <p>Enabled for your trusted account. Pay cash or M-Pesa when your order arrives.</p>
                              </button>
                            ) : (
                              <div className="payment-method-card is-locked" aria-disabled="true">
                                <div className="payment-method-head">
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", fontWeight: 700 }}>
                                    <Lock size={14} /> Pay on Delivery
                                  </span>
                                  <span className="payment-tag mono">Restricted</span>
                                </div>
                                <p>Only enabled for specific studio-approved accounts. Standard orders require Payment First.</p>
                              </div>
                            )}
                          </div>
                        </div>

                        {paymentMethod === "payment_first" && (
                          <div className="field" style={{ marginBottom: 0 }}>
                            <label htmlFor="chk-payref">
                              M-Pesa / Payment Transaction Code (Required)
                            </label>
                            <input
                              id="chk-payref"
                              required
                              maxLength={40}
                              value={paymentReference}
                              onChange={(e) => setPaymentReference(e.target.value)}
                              placeholder="Enter M-Pesa code (e.g. UBH8X4K29P)"
                            />
                          </div>
                        )}

                        <div className="grid-2" style={{ gap: "0.75rem" }}>
                          <div className="field" style={{ marginBottom: 0 }}>
                            <label htmlFor="chk-name">Full Name</label>
                            <input
                              id="chk-name"
                              required
                              maxLength={100}
                              value={customerName}
                              onChange={(e) => setCustomerName(e.target.value)}
                              placeholder="Your full name"
                            />
                          </div>
                          <div className="field" style={{ marginBottom: 0 }}>
                            <label htmlFor="chk-phone">Phone / M-Pesa Number</label>
                            <input
                              id="chk-phone"
                              type="tel"
                              required
                              maxLength={24}
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="07XX XXX XXX"
                            />
                          </div>
                          <div className="field" style={{ marginBottom: 0 }}>
                            <label htmlFor="chk-email">Email</label>
                            <input
                              id="chk-email"
                              type="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="For receipt copy"
                            />
                          </div>
                          <div className="field" style={{ marginBottom: 0 }}>
                            <label htmlFor="chk-note">Delivery Location / Note (Optional)</label>
                            <input
                              id="chk-note"
                              maxLength={140}
                              value={deliveryNote}
                              onChange={(e) => setDeliveryNote(e.target.value)}
                              placeholder="Estate, pickup, or delivery note"
                            />
                          </div>
                        </div>

                        <div className="cart-submit-row">
                          <button type="submit" className="btn btn-primary" disabled={submittingOrder}>
                            {submittingOrder ? <Loader2 size={14} className="spin-icon" /> : <Receipt size={14} />}
                            {submittingOrder ? "Verifying Order..." : "Complete Order & Get Receipt"}
                          </button>
                          <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                            <ShieldCheck size={13} /> Server-Verified Official Slip
                          </span>
                        </div>
                      </form>
                    )}
                  </>
                )}
              </aside>
      </Reveal>

      {/* Floating Bottom-Left Bag Pill when scrolled on Shop (stays clear of bottom-right Player) */}
      <AnimatePresence>
        {totalCount > 0 && !cartOpen && (
          <motion.button
            type="button"
            className="shop-float-bag no-print"
            onClick={() => setCartOpen(true)}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={{ duration: 0.2 }}
          >
            <ShoppingBag size={15} />
            <span>Bag ({totalCount})</span>
            <span className="mono">KES {total.toLocaleString()}</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Slide-Over Cart & Checkout Drawer */}
      <AnimatePresence>
        {cartOpen && (
          <motion.div
            key="cart-drawer-backdrop"
            className="cart-drawer-backdrop no-print"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setCartOpen(false)}
          >
            <motion.aside
              key="cart-drawer"
              className="cart-drawer glass-strong"
              role="dialog"
              aria-modal="true"
              aria-label="Shopping Bag Drawer"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cart-drawer-head">
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                  <ShoppingBag size={18} color="#f2f0eb" />
                  <h2 style={{ fontSize: "1.65rem", color: "var(--white)" }}>
                    Your Bag ({totalCount})
                  </h2>
                </div>
                <button
                  type="button"
                  className="player-icon-btn"
                  onClick={() => setCartOpen(false)}
                  aria-label="Close shopping bag"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="cart-drawer-scroll">
                {cart.length === 0 ? (
                  <div style={{ padding: "2rem 0", textAlign: "center", color: "var(--grey)" }}>
                    Your bag is empty. Add merch pieces from the store to check out.
                  </div>
                ) : (
                  <>
                    <div className="cart-items-list">
                      {cart.map((i) => (
                        <div key={`drawer-${i.productId}-${i.size}`} className="cart-item-row">
                          <div className="cart-item-meta">
                            {i.image ? (
                              <img
                                src={i.image}
                                alt=""
                                className="cart-item-thumb"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="cart-item-thumb-empty" aria-hidden="true">
                                <ShoppingBag size={15} />
                              </div>
                            )}
                            <div style={{ minWidth: 0 }}>
                              <p style={{ color: "var(--white)", fontWeight: 600, fontSize: "0.92rem" }}>
                                {i.name}
                              </p>
                              <p className="mono" style={{ fontSize: "0.72rem", color: "var(--grey)" }}>
                                {i.size} · KES {(i.qty * i.priceKes).toLocaleString()}
                              </p>
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                            <div className="qty-controls">
                              <button
                                type="button"
                                onClick={() => updateQty(i.productId, i.size, -1)}
                                aria-label="Decrease quantity"
                              >
                                <Minus size={12} />
                              </button>
                              <span
                                className="mono"
                                style={{
                                  minWidth: 18,
                                  textAlign: "center",
                                  fontSize: "0.78rem",
                                  fontVariantNumeric: "tabular-nums",
                                }}
                              >
                                {i.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(i.productId, i.size, 1)}
                                aria-label="Increase quantity"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                            <button
                              type="button"
                              className="player-icon-btn"
                              onClick={() => removeItem(i.productId, i.size)}
                              aria-label={`Remove ${i.name}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {!session ? (
                      <div className="checkout-auth-gate">
                        <p className="eyebrow">Account Required</p>
                        <p style={{ color: "var(--grey)", fontSize: "0.86rem", lineHeight: 1.5 }}>
                          Sign in with Google or email to submit Payment First (or Pay on Delivery if approved).
                        </p>
                        {checkoutError && (
                          <div className="notice notice-error" role="alert">
                            {checkoutError}
                          </div>
                        )}
                        <GoogleSignInButton
                          nextPath="/shop?bag=1"
                          onError={(msg) => setCheckoutError(msg)}
                        />
                        <Link
                          href="/account?next=/shop?bag=1"
                          className="btn btn-glass"
                          onClick={() => setCartOpen(false)}
                        >
                          <UserIcon size={14} />
                          Use Email / Password
                        </Link>
                      </div>
                    ) : (
                      <form id="drawer-checkout-form" onSubmit={completeOrder} className="cart-checkout-form">
                        <div className="checkout-user-strip">
                          <span className="mono" style={{ fontSize: "0.72rem", color: "var(--off)" }}>
                            {session.user.email}
                          </span>
                          <span className="mono" style={{ fontSize: "0.68rem", color: canPayOnDelivery ? "#86efac" : "var(--grey)" }}>
                            {canPayOnDelivery ? "POD Approved" : "Payment First"}
                          </span>
                        </div>

                        {checkoutError && (
                          <div className="notice notice-error" role="alert">
                            {checkoutError}
                          </div>
                        )}

                        <div className="drawer-pay-pills">
                          <button
                            type="button"
                            className={`drawer-pay-pill ${paymentMethod === "payment_first" ? "active" : ""}`}
                            onClick={() => setPaymentMethod("payment_first")}
                          >
                            Payment First
                          </button>
                          <button
                            type="button"
                            className={`drawer-pay-pill ${paymentMethod === "pay_on_delivery" ? "active" : ""}`}
                            disabled={!canPayOnDelivery}
                            onClick={() => {
                              if (canPayOnDelivery) setPaymentMethod("pay_on_delivery");
                            }}
                            title={
                              canPayOnDelivery
                                ? "Approved for Pay on Delivery"
                                : "Pay on Delivery is reserved for approved accounts"
                            }
                          >
                            {!canPayOnDelivery && <Lock size={11} />}
                            Pay on Delivery
                          </button>
                        </div>

                        {paymentMethod === "payment_first" && (
                          <div className="field" style={{ marginBottom: 0 }}>
                            <label htmlFor="dr-payref">M-Pesa / Payment Code</label>
                            <input
                              id="dr-payref"
                              required
                              maxLength={40}
                              value={paymentReference}
                              onChange={(e) => setPaymentReference(e.target.value)}
                              placeholder="e.g. UBH8X4K29P"
                            />
                          </div>
                        )}

                        <div className="field" style={{ marginBottom: 0 }}>
                          <label htmlFor="dr-name">Full Name</label>
                          <input
                            id="dr-name"
                            required
                            maxLength={100}
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            placeholder="Your full name"
                          />
                        </div>
                        <div className="field" style={{ marginBottom: 0 }}>
                          <label htmlFor="dr-phone">Phone / M-Pesa Number</label>
                          <input
                            id="dr-phone"
                            type="tel"
                            required
                            maxLength={24}
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="07XX XXX XXX"
                          />
                        </div>
                        <div className="field" style={{ marginBottom: 0 }}>
                          <label htmlFor="dr-note">Delivery Location (Optional)</label>
                          <input
                            id="dr-note"
                            maxLength={140}
                            value={deliveryNote}
                            onChange={(e) => setDeliveryNote(e.target.value)}
                            placeholder="Estate or pickup preference"
                          />
                        </div>
                      </form>
                    )}
                  </>
                )}
              </div>

              {cart.length > 0 && session && (
                <div className="cart-drawer-foot">
                  <div className="cart-drawer-total-row">
                    <span className="eyebrow">Total</span>
                    <strong className="mono" style={{ fontSize: "1.15rem", color: "var(--white)", fontVariantNumeric: "tabular-nums" }}>
                      KES {total.toLocaleString()}
                    </strong>
                  </div>
                  <button
                    type="submit"
                    form="drawer-checkout-form"
                    className="btn btn-primary"
                    style={{ width: "100%" }}
                    disabled={submittingOrder}
                  >
                    {submittingOrder ? <Loader2 size={14} className="spin-icon" /> : <Receipt size={14} />}
                    {submittingOrder ? "Verifying Order..." : "Complete Order & Get Receipt"}
                  </button>
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
