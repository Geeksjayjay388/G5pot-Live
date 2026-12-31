"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Minus,
  Plus,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Image as ImageIcon,
} from "lucide-react";
import type { CartItem, Product } from "@/lib/types";

const CART_STORAGE_KEY = "g5pot-cart-v1";

interface Props {
  product: Product;
  related: Product[];
}

export default function ProductDetailClient({ product, related }: Props) {
  const prefersReduced = useReducedMotion();
  const availableSizes = product.sizes.length > 0 ? product.sizes : ["One Size"];

  const [selectedSize, setSelectedSize] = useState<string>(availableSizes[0]);
  const [qty, setQty] = useState<number>(1);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCart(parsed);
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

  function handleAddToBag() {
    setCart((prev) => {
      const existing = prev.find(
        (i) => i.productId === product.id && i.size === selectedSize,
      );
      if (existing) {
        return prev.map((i) =>
          i === existing ? { ...i, qty: i.qty + qty } : i,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          size: selectedSize,
          qty,
          priceKes: product.priceKes,
          image: product.image,
        },
      ];
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  }

  const totalCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const totalKes = cart.reduce((sum, i) => sum + i.qty * i.priceKes, 0);

  const descriptionParagraphs = product.description
    ? product.description
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
    : [
        `Official G5POT LIVE edition piece crafted for the studio floor and everyday street rotation. Built in small batches with heavyweight monochrome finishing and crisp broadcast detailing.`,
        `Available sizes: ${availableSizes.join(", ")}. Reserve yours directly with instant receipt confirmation — no customer login required.`,
      ];

  return (
    <>
      <div className="pdp-topbar">
        <Link href="/shop" className="pdp-back-link">
          <ArrowLeft size={15} />
          <span>Back to Shop</span>
        </Link>

        <Link
          href="/shop?bag=1"
          className={`shop-bag-trigger ${justAdded ? "is-pulsing" : ""}`}
          aria-label={`Open shopping bag with ${totalCount} items`}
        >
          <ShoppingBag size={15} />
          <span>Bag</span>
          <span className="shop-bag-count mono">{totalCount}</span>
          {totalKes > 0 && (
            <span className="shop-bag-total">KES {totalKes.toLocaleString()}</span>
          )}
        </Link>
      </div>

      <section className="pdp-grid" aria-label={product.name}>
        <div className="pdp-gallery">
          <div className="pdp-media-card paper-card">
            {product.image ? (
              <img
                src={product.image}
                alt={product.name}
                className="pdp-main-img"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="pdp-media-empty">
                <ImageIcon size={36} />
                <span className="mono">No Product Photo Uploaded</span>
              </div>
            )}
            <div className="pdp-media-caption">
              <span className="eyebrow">G5POT LIVE · Studio Edition</span>
              <span className="mono">
                {availableSizes.length} {availableSizes.length === 1 ? "Format" : "Sizes"}
              </span>
            </div>
          </div>
        </div>

        <div className="pdp-buy-panel paper-card">
          <div className="pdp-buy-head">
            <div className="product-head-row">
              <span className="eyebrow">06 · G5POT Editions</span>
              <span className="pdp-badge mono">In Stock · Studio Drop</span>
            </div>

            <h1>{product.name}</h1>

            <div className="pdp-price-row">
              <span className="pdp-price">
                {product.priceKes > 0
                  ? `KES ${product.priceKes.toLocaleString()}`
                  : "Price TBA"}
              </span>
              <span className="pdp-price-note">
                Direct Order · Official Receipt
              </span>
            </div>
          </div>

          <div className="pdp-description">
            <p className="eyebrow" style={{ marginBottom: "0.45rem" }}>
              Description
            </p>
            <div className="pdp-description-copy">
              {descriptionParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </div>

          <div className="pdp-control-block">
            <div className="pdp-control-label">
              <span className="eyebrow">Select Size</span>
              <span className="mono" style={{ fontSize: "0.75rem" }}>
                Selected: {selectedSize}
              </span>
            </div>
            <div className="size-row" role="group" aria-label={`Sizes for ${product.name}`}>
              {availableSizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`size-btn ${selectedSize === s ? "active" : ""}`}
                  onClick={() => setSelectedSize(s)}
                  aria-pressed={selectedSize === s}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="pdp-control-block">
            <span className="eyebrow" style={{ display: "block", marginBottom: "0.5rem" }}>
              Quantity
            </span>
            <div className="pdp-qty-row">
              <div className="qty-controls pdp-qty-stepper">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  <Minus size={14} />
                </button>
                <span className="mono pdp-qty-value">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(20, q + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus size={14} />
                </button>
              </div>
              {product.priceKes > 0 && (
                <span className="mono" style={{ fontSize: "0.84rem" }}>
                  Subtotal: KES {(product.priceKes * qty).toLocaleString()}
                </span>
              )}
            </div>
          </div>

          <div className="pdp-actions">
            <motion.button
              type="button"
              whileTap={prefersReduced ? undefined : { scale: 0.98 }}
              className="btn btn-primary"
              style={{ flex: 1, minHeight: "48px" }}
              onClick={handleAddToBag}
            >
              {justAdded ? (
                <>
                  <Check size={15} /> Added to Bag
                </>
              ) : (
                <>
                  <ShoppingBag size={15} /> Add to Bag
                </>
              )}
            </motion.button>

            <Link
              href="/shop?bag=1"
              className="btn btn-glass"
              style={{ minHeight: "48px" }}
            >
              <span>View Bag ({totalCount})</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <ul className="pdp-assurances">
            <li>
              <ShieldCheck size={15} />
              <span>No account or sign-in required — guest checkout in seconds.</span>
            </li>
            <li>
              <Receipt size={15} />
              <span>Instant official itemized receipt ready to copy or save as PDF.</span>
            </li>
            <li>
              <Truck size={15} />
              <span>Direct G5POT LIVE confirmation for Nairobi delivery or studio pickup.</span>
            </li>
          </ul>
        </div>
      </section>

      {related.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <p className="eyebrow">G5POT Editions</p>
              <h2 style={{ marginTop: "0.35rem" }}>More From The Drop</h2>
            </div>
            <Link href="/shop" className="section-link">
              All Merch <ArrowRight size={14} />
            </Link>
          </div>

          <div className="shop-grid">
            {related.map((item) => {
              const href = `/shop/${encodeURIComponent(item.id)}`;
              return (
                <article key={item.id} className="product-card paper-card">
                  <Link
                    href={href}
                    className="product-media product-media-link"
                    aria-label={`View ${item.name}`}
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="product-img"
                      />
                    ) : (
                      <div className="product-media-empty">
                        <ImageIcon size={24} />
                        <span className="mono">No Photo Uploaded</span>
                      </div>
                    )}
                  </Link>
                  <div className="product-body">
                    <div className="product-head-row">
                      <span className="eyebrow">G5POT Apparel</span>
                      <span className="product-price-pill">
                        {item.priceKes > 0
                          ? `KES ${item.priceKes.toLocaleString()}`
                          : "TBA"}
                      </span>
                    </div>
                    <h3>
                      <Link href={href} className="product-title-link">
                        {item.name}
                      </Link>
                    </h3>
                    {item.description && (
                      <p className="product-excerpt">{item.description}</p>
                    )}
                    <div style={{ marginTop: "auto", paddingTop: "0.4rem" }}>
                      <Link
                        href={href}
                        className="btn btn-primary btn-sm"
                        style={{ width: "100%" }}
                      >
                        View Piece <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
