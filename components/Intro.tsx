"use client";
import { useEffect, useState } from "react";
import BrandLogo from "./BrandLogo";

/**
 * Broadcast opening welcome screen.
 * Displays the official logo cleanly; ready to swap in the custom animated
 * intro video once provided. Monochrome only, skippable, once per visitor.
 */
export default function Intro() {
  const [show, setShow] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || localStorage.getItem("g5pot-intro-seen")) return;
    setShow(true);
    const t1 = setTimeout(() => setLeaving(true), 2400);
    const t2 = setTimeout(() => finish(), 3000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function finish() {
    try {
      localStorage.setItem("g5pot-intro-seen", "1");
    } catch {
      // Ignore storage access errors in restricted contexts
    }
    setShow(false);
  }

  if (!show) return null;
  return (
    <div className={`intro ${leaving ? "intro-leaving" : ""}`} role="presentation">
      {/* Placeholder frame ready for upcoming animated intro video */}
      <div className="intro-logo-wrap" aria-label="G5POT LIVE">
        <BrandLogo className="brand-logo-intro" />
      </div>
      <p className="intro-meta">The Broadcast</p>
      <button className="intro-skip" onClick={finish}>
        Skip intro
      </button>
    </div>
  );
}
