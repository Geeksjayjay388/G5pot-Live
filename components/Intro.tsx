"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, Volume2, VolumeX } from "lucide-react";

const INTRO_STORAGE_KEY = "g5pot-intro-date";
const INTRO_VIDEO_SRC = "/assets/aistudio/intro_6af2826a.mp4";

function getLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function hasVisitedToday(todayKey: string): boolean {
  try {
    if (localStorage.getItem(INTRO_STORAGE_KEY) === todayKey) return true;
  } catch {
    // Ignore storage restriction and check session fallback
  }
  try {
    if (sessionStorage.getItem(INTRO_STORAGE_KEY) === todayKey) return true;
  } catch {
    // Ignore storage restriction
  }
  return false;
}

function markVisitedToday(todayKey: string) {
  try {
    localStorage.setItem(INTRO_STORAGE_KEY, todayKey);
  } catch {
    // Ignore storage restriction
  }
  try {
    sessionStorage.setItem(INTRO_STORAGE_KEY, todayKey);
  } catch {
    // Ignore storage restriction
  }
}

/**
 * Broadcast Opening Welcome Screen
 * Plays the custom monochrome G5POT LIVE MP4 once per calendar day for visitors
 * (never on /admin or when prefers-reduced-motion is active).
 */
export default function Intro() {
  const pathname = usePathname();
  const videoRef = useRef<HTMLVideoElement>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [show, setShow] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);

  const dismiss = useCallback(() => {
    setLeaving(true);
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    exitTimerRef.current = setTimeout(() => {
      setShow(false);
    }, 520);
  }, []);

  useEffect(() => {
    if (pathname?.startsWith("/admin")) return;
    if (typeof window === "undefined") return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const todayKey = getLocalDateKey();
    if (hasVisitedToday(todayKey)) return;

    // Mark today's visit immediately so refreshes or tab hops on the same day skip it
    markVisitedToday(todayKey);
    setShow(true);

    // Safety ceiling in case video fails or stalls on slow mobile networks
    safetyTimerRef.current = setTimeout(() => {
      dismiss();
    }, 9800);

    return () => {
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
  }, [pathname, dismiss]);

  // Lock page scroll and allow Escape key to skip while overlay is visible
  useEffect(() => {
    if (!show) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKeyDown);

    // Ensure muted autoplay initiates cleanly
    const vid = videoRef.current;
    if (vid) {
      vid.play().catch(() => {
        // Fallback timeout will gracefully release if browser blocks autoplay
      });
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [show, dismiss]);

  function toggleMute() {
    const vid = videoRef.current;
    const nextMuted = !muted;
    if (vid) {
      vid.muted = nextMuted;
      if (!nextMuted && vid.paused) {
        vid.play().catch(() => {});
      }
    }
    setMuted(nextMuted);
  }

  function handleTimeUpdate() {
    const vid = videoRef.current;
    if (!vid || !vid.duration || Number.isNaN(vid.duration)) return;
    const pct = Math.min(100, Math.max(0, (vid.currentTime / vid.duration) * 100));
    setProgress(pct);
  }

  if (!show) return null;

  return (
    <div
      className={`intro ${leaving ? "intro-leaving" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="G5POT LIVE Broadcast Intro"
    >
      {/* Top broadcast signal header */}
      <div className="intro-hud intro-hud-top">
        <span className="intro-signal">
          <i className="intro-signal-dot" aria-hidden="true" />
          CH 01 // SIGNAL ACQUIRED
        </span>
        <span className="intro-session-tag">Daily Tune-In</span>
      </div>

      {/* Seamless pure-black cinema stage */}
      <div className="intro-video-stage">
        <video
          ref={videoRef}
          className="intro-video"
          src={INTRO_VIDEO_SRC}
          autoPlay
          muted={muted}
          playsInline
          preload="auto"
          onTimeUpdate={handleTimeUpdate}
          onEnded={() => {
            setProgress(100);
            dismiss();
          }}
          onError={() => {
            dismiss();
          }}
        />
      </div>

      {/* Bottom broadcast controls & frequency progress bar */}
      <div className="intro-hud intro-hud-bottom">
        <button
          type="button"
          className="intro-btn"
          onClick={toggleMute}
          aria-label={muted ? "Unmute intro audio" : "Mute intro audio"}
        >
          {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          <span>{muted ? "Sound Off" : "Sound On"}</span>
        </button>

        <button type="button" className="intro-btn intro-btn-primary" onClick={dismiss}>
          <span>Enter Station</span>
          <ArrowRight size={14} />
        </button>
      </div>

      <div className="intro-progress-track" aria-hidden="true">
        <div className="intro-progress-fill" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
