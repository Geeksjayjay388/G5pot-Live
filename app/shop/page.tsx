"use client";
import { useEffect, useState } from "react";
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Check,
  Receipt,
  Printer,
  RotateCcw,
} from "lucide-react";
import { matchProductImage } from "@/lib/placeholders";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { CartItem, Product } from "@/lib/types";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/MotionPrimitives";
import BrandLogo from "@/components/BrandLogo";

interface OrderReceipt {
  receiptNo: string;
  createdAt: string;
  customerName: string;
  phone: string;
  email: string;
  items: CartItem[];
  totalKes: number;
}

function generateReceiptNo() {
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `G5-${year}-${suffix}`;
}

export default function ShopPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const [addedId, setAddedId] = useState<string | null>(null);

  // Guest checkout (zero account/login required)
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setLoadingProducts(false);
      return;
    }
    let active = true;
    supabase
      .from("products")
      .select("id, name, price_kes, sizes, active")
      .eq("active", true)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (!error && Array.isArray(data)) {
          const mapped: Product[] = data.map((row) => ({
            id: String(row.id),
            name: row.name,
            priceKes: Number(row.price_kes) || 0,
            sizes: Array.isArray(row.sizes) && row.sizes.length > 0 ? row.sizes : ["One Size"],
            image: matchProductImage(row.name),
          }));
          setProducts(mapped);
        }
        setLoadingProducts(false);
      });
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
      return [...c, { productId, name: p.name, size, qty: 1, priceKes: p.priceKes }];
    });
    setAddedId(productId);
    setTimeout(() => setAddedId((curr) => (curr === productId ? null : curr)), 1200);
  }

  function updateQty(productId: string, size: string, delta: number) {
    setCart((c) =>
      c
        .map((i) =>
          i.productId === productId && i.size === size ? { ...i, qty: i.qty + delta } : i
        )
        .filter((i) => i.qty > 0)
    );
  }

  function removeItem(productId: string, size: string) {
    setCart((c) => c.filter((i) => !(i.productId === productId && i.size === size)));
  }

  function generateOrderReceipt(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (cart.length === 0) {
      setCheckoutError("Add at least one item before generating an order receipt.");
      return;
    }
    const cleanPhone = phone.trim();
    if (cleanPhone.length < 7) {
      setCheckoutError("Enter a valid phone / M-Pesa number for your receipt.");
      return;
    }
    setCheckoutError("");
    const totalKes = cart.reduce((s, i) => s + i.qty * i.priceKes, 0);
    setReceipt({
      receiptNo: generateReceiptNo(),
      createdAt: new Date().toISOString(),
      customerName: customerName.trim(),
      phone: cleanPhone,
      email: email.trim(),
      items: [...cart],
      totalKes,
    });
  }

  function startNewOrder() {
    setReceipt(null);
    setCart([]);
    setCustomerName("");
    setPhone("");
    setEmail("");
  }

  const totalCount = cart.reduce((s, i) => s + i.qty, 0);
  const total = cart.reduce((s, i) => s + i.qty * i.priceKes, 0);

  return (
    <>
      <header className="page-header no-print">
        <p className="eyebrow">06 · G5POT Editions</p>
        <h1>Shop</h1>
        <p className="page-lead">
          No account or login required. Select your pieces, enter your phone number, and generate an itemized order summary to share or print.
        </p>
      </header>

      <div className="no-print">
        {loadingProducts ? (
          <div className="grid-3" aria-hidden="true">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="product-card paper-card" style={{ minHeight: 360 }}>
                <div className="ep-skel-block" style={{ aspectRatio: "4 / 3" }} />
                <div style={{ padding: "1.35rem", display: "grid", gap: "0.75rem" }}>
                  <div className="ep-skel-line" style={{ width: "45%" }} />
                  <div className="ep-skel-line" style={{ width: "80%", height: 22 }} />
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
          <StaggerGroup className="grid-3">
            {products.map((p) => {
              const selectedSize = sizes[p.id] ?? p.sizes[0];
              const justAdded = addedId === p.id;
              return (
                <StaggerItem key={p.id}>
                  <article className="product-card paper-card">
                    <div className="product-media">
                      <img
                        src={p.image || matchProductImage(p.name)}
                        alt={p.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="product-img"
                      />
                    </div>

                    <div className="product-body">
                      <div className="product-head-row">
                        <span className="eyebrow">G5POT Apparel</span>
                        <span className="product-price-pill">
                          {p.priceKes > 0 ? `KES ${p.priceKes.toLocaleString()}` : "TBA"}
                        </span>
                      </div>

                      <h3>{p.name}</h3>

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

                      <button
                        type="button"
                        className={`btn ${justAdded ? "btn-glass" : "btn-primary"}`}
                        onClick={() => add(p.id)}
                        style={{ width: "100%", marginTop: "auto" }}
                      >
                        {justAdded ? (
                          <>
                            <Check size={14} /> Added to Cart
                          </>
                        ) : (
                          <>
                            <ShoppingBag size={14} /> Add to Cart
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        )}
      </div>

      {/* Printable Order Receipt OR Guest Cart & Checkout */}
      {receipt ? (
        <Reveal>
          <section className="receipt-card glass-strong" aria-label="Order receipt">
            <div className="receipt-head">
              <div>
                <BrandLogo className="brand-logo-receipt" />
                <p className="eyebrow" style={{ marginTop: "0.65rem" }}>G5POT LIVE · Official Order Summary</p>
                <h2 style={{ fontSize: "2.2rem", color: "var(--white)", marginTop: "0.25rem" }}>
                  Receipt {receipt.receiptNo}
                </h2>
                <p className="mono" style={{ fontSize: "0.74rem", color: "var(--grey)", marginTop: "0.25rem" }}>
                  {new Date(receipt.createdAt).toLocaleString("en-KE")}
                </p>
              </div>
              <span className="receipt-stamp mono">
                Order Summary · Unpaid
              </span>
            </div>

            <div className="receipt-meta-grid">
              <div>
                <span className="eyebrow">Customer</span>
                <p style={{ color: "var(--white)", fontWeight: 600, marginTop: "0.2rem" }}>
                  {receipt.customerName}
                </p>
              </div>
              <div>
                <span className="eyebrow">Phone / M-Pesa Number</span>
                <p className="mono" style={{ color: "var(--white)", marginTop: "0.2rem" }}>
                  {receipt.phone}
                </p>
              </div>
              {receipt.email && (
                <div>
                  <span className="eyebrow">Email</span>
                  <p style={{ color: "var(--off)", marginTop: "0.2rem" }}>
                    {receipt.email}
                  </p>
                </div>
              )}
            </div>

            <div className="receipt-items">
              <div className="receipt-row receipt-row-head mono">
                <span>Item</span>
                <span>Qty</span>
                <span style={{ textAlign: "right" }}>Subtotal</span>
              </div>
              {receipt.items.map((item) => (
                <div key={`${item.productId}-${item.size}`} className="receipt-row">
                  <span>
                    <strong style={{ color: "var(--white)" }}>{item.name}</strong>{" "}
                    <span className="mono" style={{ color: "var(--grey)", fontSize: "0.76rem" }}>
                      ({item.size})
                    </span>
                  </span>
                  <span className="mono">×{item.qty}</span>
                  <span className="mono" style={{ textAlign: "right", color: "var(--white)" }}>
                    KES {(item.qty * item.priceKes).toLocaleString()}
                  </span>
                </div>
              ))}
              <div className="receipt-row receipt-total">
                <span>Total</span>
                <span />
                <span className="mono" style={{ textAlign: "right", color: "var(--white)" }}>
                  KES {receipt.totalKes.toLocaleString()}
                </span>
              </div>
            </div>

            <p className="notice no-print">
              Order summary saved for print or PDF — no payment has been charged online yet. Share your receipt reference with G5POT LIVE to confirm delivery and payment.
            </p>

            <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => window.print()}
              >
                <Printer size={14} />
                Print / Save PDF
              </button>
              <button
                type="button"
                className="btn btn-glass"
                onClick={startNewOrder}
              >
                <RotateCcw size={14} />
                New Order
              </button>
            </div>
          </section>
        </Reveal>
      ) : (
        <Reveal delay={0.08}>
          <aside className="cart-panel glass-strong no-print" aria-label="Shopping cart">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "baseline",
                justifyContent: "space-between",
                gap: "0.75rem",
                paddingBottom: "0.85rem",
                borderBottom: "1px solid var(--line)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <ShoppingBag size={18} color="#f2f0eb" />
                <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>
                  Cart ({totalCount})
                </h2>
              </div>
              <p className="mono" style={{ fontSize: "1rem", color: "var(--white)" }}>
                Total: KES {total.toLocaleString()}
              </p>
            </div>

            {cart.length === 0 ? (
              <p style={{ color: "var(--grey)", fontSize: "0.92rem" }}>
                Your cart is empty. Select a size above to add an item—no login required.
              </p>
            ) : (
              <>
                <div>
                  {cart.map((i) => (
                    <div key={`${i.productId}-${i.size}`} className="cart-item-row">
                      <div style={{ minWidth: 0 }}>
                        <p style={{ color: "var(--white)", fontWeight: 600 }}>{i.name}</p>
                        <p className="mono" style={{ fontSize: "0.74rem", color: "var(--grey)" }}>
                          Size {i.size} · KES {(i.qty * i.priceKes).toLocaleString()}
                        </p>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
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
                            style={{ minWidth: 20, textAlign: "center", fontSize: "0.8rem" }}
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
                        <button
                          type="button"
                          className="player-icon-btn"
                          onClick={() => removeItem(i.productId, i.size)}
                          aria-label={`Remove ${i.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Guest Checkout Form (no sign-in needed!) */}
                <form
                  onSubmit={generateOrderReceipt}
                  style={{
                    display: "grid",
                    gap: "0.9rem",
                    paddingTop: "1rem",
                    borderTop: "1px solid var(--line)",
                  }}
                >
                  <p className="eyebrow">Guest Checkout · Receipt Details (No Login)</p>

                  {checkoutError && (
                    <div className="notice notice-error" role="alert">
                      {checkoutError}
                    </div>
                  )}

                  <div className="grid-3" style={{ gap: "0.75rem" }}>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="chk-name">Full Name</label>
                      <input
                        id="chk-name"
                        required
                        maxLength={100}
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Your name"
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
                      <label htmlFor="chk-email">Email (Optional)</label>
                      <input
                        id="chk-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="For receipt copy"
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "1rem",
                      marginTop: "0.25rem",
                    }}
                  >
                    <button type="submit" className="btn btn-primary">
                      <Receipt size={14} />
                      Generate Order Summary
                    </button>
                    <span className="eyebrow">Direct Delivery Confirmation</span>
                  </div>
                </form>
              </>
            )}

            <p className="notice">
              Generate a printable order summary with no account required. Confirm payment and delivery directly with G5POT LIVE.
            </p>
          </aside>
        </Reveal>
      )}
    </>
  );
}
