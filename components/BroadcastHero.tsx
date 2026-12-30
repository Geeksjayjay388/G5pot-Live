"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { Play, ArrowRight, Radio } from "lucide-react";
import { MagneticWrap } from "./MotionPrimitives";

const EASE_BROADCAST = [0.22, 1, 0.36, 1] as const;

const BAR_COUNT = 38;
const BASE_HEIGHTS = Array.from({ length: BAR_COUNT }, (_, i) => {
  const norm = (i / (BAR_COUNT - 1)) * 2 - 1;
  const bell = Math.exp(-norm * norm * 2.1);
  const ripple = 0.68 + 0.32 * Math.sin(i * 1.15);
  return Math.max(0.14, bell * ripple * 0.88);
});

export default function BroadcastHero({ episodeCount }: { episodeCount: number }) {
  const heroRef = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();

  // Cursor-driven parallax motion values
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const smoothX = useSpring(rawX, { stiffness: 120, damping: 24, mass: 0.6 });
  const smoothY = useSpring(rawY, { stiffness: 120, damping: 24, mass: 0.6 });

  const micX = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);
  const micY = useTransform(smoothY, [-0.5, 0.5], [-10, 10]);
  const bgX = useTransform(smoothX, [-0.5, 0.5], [16, -16]);
  const bgY = useTransform(smoothY, [-0.5, 0.5], [10, -10]);
  const ringX = useTransform(smoothX, [-0.5, 0.5], [-8, 8]);
  const ringY = useTransform(smoothY, [-0.5, 0.5], [-6, 6]);

  const [cursorNormX, setCursorNormX] = useState(0.5);
  const [micError, setMicError] = useState(false);

  // Subtle ambient waveform pulse synced cleanly to rAF when reduced motion is off
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (prefersReduced) return;
    let raf = 0;
    let last = 0;
    const loop = (ts: number) => {
      if (ts - last > 55) {
        setPhase(ts * 0.0014);
        last = ts;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [prefersReduced]);

  function handleMouseMove(e: React.MouseEvent<HTMLElement>) {
    if (prefersReduced || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    rawX.set(nx - 0.5);
    rawY.set(ny - 0.5);
    setCursorNormX(Math.max(0, Math.min(1, nx)));
  }

  function handleMouseLeave() {
    rawX.set(0);
    rawY.set(0);
    setCursorNormX(0.5);
  }

  return (
    <section
      ref={heroRef}
      className="hero-studio"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* Atmosphere & Halftone Layers */}
      <motion.div
        className="hero-spotlight"
        style={prefersReduced ? undefined : { x: bgX, y: bgY }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.1, ease: EASE_BROADCAST }}
        aria-hidden="true"
      />
      <div className="hero-halftone" aria-hidden="true" />

      {/* Moving monochrome frequency lines */}
      <motion.div
        className="hero-freq-lines"
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.28 }}
        transition={{ duration: 1.3, delay: 0.2 }}
        aria-hidden="true"
      >
        <svg
          className="hero-freq-svg"
          viewBox="0 0 1440 760"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M0 240 Q 180 210, 360 245 T 720 235 T 1080 250 T 1440 230"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1"
          />
          <path
            d="M0 380 Q 240 430, 480 375 T 960 390 T 1440 365"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1"
          />
          <path
            d="M0 520 Q 200 495, 420 530 T 860 510 T 1440 535"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1"
          />
          <path
            d="M0 640 Q 320 620, 640 650 T 1280 630 T 1440 640"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="0.75"
          />
        </svg>
      </motion.div>

      <div className="hero-inner">
        {/* Left: Editorial Copy & Broadcast Controls */}
        <div className="hero-copy">
          <motion.div
            className="hero-brand-bar"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.08, ease: EASE_BROADCAST }}
          >
            <span className="status-inline status-standby">
              <i className="status-standby-ring" aria-hidden="true" />
              Broadcast Standby
            </span>
          </motion.div>

          <h1 className="hero-headline-wrap">
            <span className="hero-line-mask">
              <motion.span
                className="hero-headline"
                style={{ display: "block" }}
                initial={{ y: "105%" }}
                animate={{ y: "0%" }}
                transition={{ duration: 0.85, delay: 0.25, ease: EASE_BROADCAST }}
              >
                Not just a podcast.
              </motion.span>
            </span>
            <span className="hero-line-mask">
              <motion.span
                className="hero-headline hero-headline-outline"
                style={{ display: "block" }}
                initial={{ y: "105%" }}
                animate={{ y: "0%" }}
                transition={{ duration: 0.85, delay: 0.4, ease: EASE_BROADCAST }}
              >
                It&apos;s a broadcast.
              </motion.span>
            </span>
          </h1>

          <motion.p
            className="hero-tagline"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.56, ease: EASE_BROADCAST }}
          >
            Unfiltered conversations. Real culture. Unscripted energy.
          </motion.p>

          <motion.div
            className="hero-ctas"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.68, ease: EASE_BROADCAST }}
          >
            <MagneticWrap strength={0.2}>
              <Link href="/episodes" className="btn btn-primary">
                <Play size={14} fill="currentColor" />
                Watch Episodes
              </Link>
            </MagneticWrap>

            <Link href="/live" className="btn btn-glass">
              Explore the Station
              <ArrowRight size={14} />
            </Link>
          </motion.div>

          {/* Subtle Glass Broadcast Status Panel */}
          <motion.div
            className="hero-console-strip glass"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.82, ease: EASE_BROADCAST }}
          >
            <div className="hero-console-item">
              <Radio size={13} />
              <span>Feed</span>
              <strong>@hhthepriest</strong>
            </div>
            <span className="hero-sep" aria-hidden="true">·</span>
            <div className="hero-console-item">
              <span>Archive</span>
              <strong>{episodeCount} {episodeCount === 1 ? "Episode" : "Episodes"}</strong>
            </div>
            <span className="hero-sep" aria-hidden="true">·</span>
            <div className="hero-console-item">
              <span>Stream</span>
              <strong>Offline</strong>
            </div>
          </motion.div>
        </div>

        {/* Right: 3D-Inspired Monochrome Studio Microphone + Reactive Waveform */}
        <div className="hero-stage" aria-hidden="true">
          {/* Concentric Sound-Wave Rings */}
          <motion.div
            className="hero-ring hero-ring-3"
            style={prefersReduced ? undefined : { x: ringX, y: ringY }}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.1, delay: 0.25, ease: EASE_BROADCAST }}
          />
          <motion.div
            className="hero-ring hero-ring-2"
            style={prefersReduced ? undefined : { x: ringX, y: ringY }}
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.0, delay: 0.2, ease: EASE_BROADCAST }}
          />
          <motion.div
            className="hero-ring hero-ring-1"
            style={prefersReduced ? undefined : { x: micX, y: micY }}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.95, delay: 0.15, ease: EASE_BROADCAST }}
          />

          {/* Audio Waveform Bars Reacting to Cursor Position */}
          <motion.div
            className="hero-waveform"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.0, delay: 0.35 }}
          >
            {BASE_HEIGHTS.map((base, i) => {
              const barPos = i / (BAR_COUNT - 1);
              const dist = Math.abs(barPos - cursorNormX);
              const cursorBoost = prefersReduced ? 0 : Math.exp(-dist * dist * 16) * 0.26;
              const wave = prefersReduced ? 0 : Math.sin(phase * 2.1 + i * 0.55) * 0.12;
              const scaleY = Math.max(0.12, Math.min(0.92, base + wave + cursorBoost));
              const isRedPeak = (i >= 16 && i <= 21 && i % 2 === 0) || scaleY > 0.78;
              return (
                <span
                  key={i}
                  className={`hero-wave-bar ${isRedPeak ? "hero-wave-bar-accent" : ""}`}
                  style={{
                    height: "74%",
                    transform: `scaleY(${scaleY.toFixed(3)})`,
                    opacity: (0.28 + scaleY * 0.55).toFixed(2),
                  }}
                />
              );
            })}
          </motion.div>

          {/* Foreground Condenser Microphone with Parallax & Gentle Float */}
          <motion.div
            className="hero-mic-frame"
            style={prefersReduced ? undefined : { x: micX, y: micY }}
            initial={{ opacity: 0, scale: 0.93, y: 26 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 1.05, delay: 0.16, ease: EASE_BROADCAST }}
          >
            <motion.div
              style={{ width: "100%", height: "100%" }}
              animate={prefersReduced ? undefined : { y: [0, -8, 0] }}
              transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
            >
              {!micError ? (
                <img
                  src="/images/hero-studio-mic.jpg"
                  alt=""
                  className="hero-mic-img"
                  referrerPolicy="no-referrer"
                  onError={() => setMicError(true)}
                />
              ) : (
                <div
                  className="hero-mic-img"
                  style={{
                    display: "grid",
                    placeItems: "center",
                    background: "radial-gradient(circle, #1e1e1e, #080808)",
                  }}
                >
                  <Radio size={72} color="#f2f0eb" opacity={0.35} />
                </div>
              )}
            </motion.div>
          </motion.div>

          <motion.div
            className="hero-stage-caption glass"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.9, ease: EASE_BROADCAST }}
          >
            Studio Channel 01 · Signal Ready
          </motion.div>
        </div>
      </div>
    </section>
  );
}
