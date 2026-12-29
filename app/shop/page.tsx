"use client";
import { useState } from "react";
import { PLACEHOLDER_PRODUCTS } from "@/lib/placeholders";
import type { CartItem } from "@/lib/types";

export default function ShopPage() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [sizes, setSizes] = useState<Record<string, string>>({});

  function add(productId: string) {
    const p = PLACEHOLDER_PRODUCTS.find((x) => x.id === productId);
    if (!p) return;
    const size = sizes[productId] ?? p.sizes[0];
    setCart((c) => {
      const found = c.find((i) => i.productId === productId && i.size === size);
      if (found) return c.map((i) => (i === found ? { ...i, qty: i.qty + 1 } : i));
      return [...c, { productId, name: p.name, size, qty: 1, priceKes: p.priceKes }];
    });
  }

  const total = cart.reduce((s, i) => s + i.qty * i.priceKes, 0);

  return (
    <>
      <p className="eyebrow">CH 06 · G5POT Shop</p>
      <h1 style={{ fontSize: "clamp(3rem,10vw,6rem)" }}>Shop</h1>
      <section className="section"><div className="grid">
        {PLACEHOLDER_PRODUCTS.map((p) => (
          <article key={p.id} className="tape">
            <div className="tape-thumb tape-thumb-empty">[PLACEHOLDER photo]</div>
            <h3>{p.name}</h3>
            <p>KES {p.priceKes.toLocaleString()} [PLACEHOLDER price]</p>
            <label>Size
              <select value={sizes[p.id] ?? p.sizes[0]} onChange={(e) => setSizes({ ...sizes, [p.id]: e.target.value })}>
                {p.sizes.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <button onClick={() => add(p.id)}>Add to cart</button>
          </article>
        ))}
      </div></section>

      <aside className="cart-drawer" aria-label="Cart">
        <h2>Cart ({cart.reduce((s, i) => s + i.qty, 0)})</h2>
        {cart.length === 0 ? <p>Cart is empty.</p> : cart.map((i) => (
          <p key={`${i.productId}-${i.size}`}>{i.name} · {i.size} × {i.qty} — KES {(i.qty * i.priceKes).toLocaleString()}</p>
        ))}
        <p><strong>Total: KES {total.toLocaleString()}</strong></p>
        <button disabled>Checkout [Phase 2 — aggregator M-Pesa + card]</button>
        <p className="notice">Prices are re-validated server-side at checkout; browser totals are never trusted. No card details are ever stored.</p>
      </aside>
    </>
  );
}
