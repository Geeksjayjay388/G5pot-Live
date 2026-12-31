import Link from "next/link";
import { ArrowLeft, ShoppingBag } from "lucide-react";

export default function ProductNotFound() {
  return (
    <section
      className="paper-card"
      style={{
        marginTop: "2.5rem",
        borderRadius: "var(--r-xl)",
        padding: "clamp(2.25rem, 5vw, 3.75rem)",
        display: "grid",
        gap: "0.85rem",
        placeItems: "center",
        textAlign: "center",
      }}
    >
      <ShoppingBag size={30} color="#0b0b0b" />
      <span className="eyebrow">06 · G5POT Editions</span>
      <h1 style={{ fontSize: "clamp(2rem, 4vw, 2.8rem)", color: "#0b0b0b" }}>
        Piece Not Found
      </h1>
      <p style={{ color: "#4b4942", maxWidth: "46ch", fontSize: "0.95rem" }}>
        This item is no longer active or the link has changed. Explore what is currently live in the G5POT store.
      </p>
      <div style={{ marginTop: "0.4rem" }}>
        <Link href="/shop" className="btn btn-primary">
          <ArrowLeft size={14} /> Return to Shop
        </Link>
      </div>
    </section>
  );
}
