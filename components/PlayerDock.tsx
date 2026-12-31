"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  ExternalLink,
  X,
  Radio,
  Settings,
} from "lucide-react";
import { usePlayer } from "./PlayerContext";

const QUALITY_OPTIONS = [
  { value: "default", label: "Auto" },
  { value: "hd1080", label: "1080p" },
  { value: "hd720", label: "720p" },
  { value: "large", label: "480p" },
  { value: "medium", label: "360p" },
] as const;

const QUALITY_STORAGE_KEY = "g5pot-video-quality";

/**
 * Compact Bottom-Right Floating Broadcast Player.
 * Renders as a small corner play widget tucked on the bottom-right side of the
 * screen (not a wide bottom bar), and expands into a 16:9 cinema modal without
 * interrupting playback.
 */
export default function PlayerDock() {
  const {
    current,
    isPlaying,
    isExpanded,
    volume,
    muted,
    setIsPlaying,
    toggleExpanded,
    setExpanded,
    setVolume,
    toggleMute,
    close,
  } = usePlayer();

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [origin, setOrigin] = useState("");
  const [iframeReady, setIframeReady] = useState(false);
  const [quality, setQuality] = useState<string>("default");
  const [initialQuality, setInitialQuality] = useState<string>("default");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
      try {
        const saved = localStorage.getItem(QUALITY_STORAGE_KEY);
        if (saved && QUALITY_OPTIONS.some((o) => o.value === saved)) {
          setQuality(saved);
          setInitialQuality(saved);
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  useEffect(() => {
    setIframeReady(false);
    setInitialQuality(quality);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  // Listen to real YouTube IFrame state events (playing/paused/ended)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!event.origin.includes("youtube.com")) return;
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (!data || typeof data !== "object") return;
        const playerState =
          data.event === "onStateChange"
            ? data.info
            : data.event === "infoDelivery" && data.info && typeof data.info.playerState === "number"
              ? data.info.playerState
              : null;

        if (playerState === 1) setIsPlaying(true);
        else if (playerState === 2 || playerState === 0) setIsPlaying(false);
      } catch {
        // Ignore non-JSON postMessage frames
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [setIsPlaying]);

  function sendCommand(func: string, args: unknown[] = []) {
    const win = iframeRef.current?.contentWindow;
    if (!win || !current || current.placeholder) return;
    win.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  }

  function handleIframeLoad() {
    setIframeReady(true);
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(JSON.stringify({ event: "listening", id: "g5pot-dock" }), "*");
    if (muted || volume === 0) {
      win.postMessage(JSON.stringify({ event: "command", func: "mute", args: [] }), "*");
    } else {
      win.postMessage(JSON.stringify({ event: "command", func: "unMute", args: [] }), "*");
      win.postMessage(JSON.stringify({ event: "command", func: "setVolume", args: [volume] }), "*");
    }
    if (isPlaying) {
      win.postMessage(JSON.stringify({ event: "command", func: "playVideo", args: [] }), "*");
    }
    if (quality !== "default") {
      win.postMessage(
        JSON.stringify({ event: "command", func: "setPlaybackQualityRange", args: [quality, quality] }),
        "*",
      );
      win.postMessage(
        JSON.stringify({ event: "command", func: "setPlaybackQuality", args: [quality] }),
        "*",
      );
    }
  }

  function handleQualityChange(nextQuality: string) {
    setQuality(nextQuality);
    try {
      localStorage.setItem(QUALITY_STORAGE_KEY, nextQuality);
    } catch {
      // Ignore storage errors
    }
    if (iframeReady) {
      sendCommand("setPlaybackQualityRange", [nextQuality, nextQuality]);
      sendCommand("setPlaybackQuality", [nextQuality]);
    }
  }

  function handleTogglePlay() {
    if (!current || current.placeholder) return;
    const next = !isPlaying;
    setIsPlaying(next);
    if (iframeReady) {
      sendCommand(next ? "playVideo" : "pauseVideo");
    }
  }

  useEffect(() => {
    if (!iframeReady || !current || current.placeholder) return;
    if (muted || volume === 0) {
      sendCommand("mute");
    } else {
      sendCommand("unMute");
      sendCommand("setVolume", [volume]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volume, muted, iframeReady]);

  useEffect(() => {
    if (!isExpanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isExpanded, setExpanded]);

  const embedUrl =
    current && !current.placeholder
      ? `https://www.youtube.com/embed/${current.id}?autoplay=1&playsinline=1&rel=0&enablejsapi=1${
          initialQuality !== "default" ? `&vq=${encodeURIComponent(initialQuality)}` : ""
        }${origin ? `&origin=${encodeURIComponent(origin)}` : ""}`
      : null;

  return (
    <>
      {/* Dimmed backdrop when expanded */}
      <AnimatePresence>
        {current && isExpanded && (
          <motion.div
            key="player-modal-backdrop"
            className="player-expanded-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setExpanded(false)}
          />
        )}
      </AnimatePresence>

      {/* Bottom-Right Floating Corner Play Pod (expands smoothly to cinema modal) */}
      <AnimatePresence>
        {current && (
          <div
            key="player-dock-shell"
            className={`player-dock-shell ${isExpanded ? "is-expanded" : ""}`}
          >
            <motion.div
              className={`player-dock glass-strong ${isExpanded ? "player-dock-expanded" : ""}`}
              role={isExpanded ? "dialog" : "region"}
              aria-label={isExpanded ? `Now playing: ${current.title}` : "Mini broadcast player"}
              initial={{ y: 24, scale: 0.94, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: 24, scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              {isExpanded && (
                <div className="player-exp-header">
                  <div style={{ minWidth: 0 }}>
                    <p className="eyebrow">Now Playing</p>
                    <h2 className="player-exp-title">{current.title}</h2>
                  </div>
                  <div style={{ display: "flex", gap: "0.35rem", flexShrink: 0 }}>
                    <button
                      type="button"
                      className="player-icon-btn"
                      onClick={() => setExpanded(false)}
                      aria-label="Minimize to corner player"
                    >
                      <Minimize2 size={16} />
                    </button>
                    <button
                      type="button"
                      className="player-icon-btn"
                      onClick={close}
                      aria-label="Close player"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>
              )}

              {/* Visible miniature YouTube preview in corner pod (morphs cleanly to 16:9 when expanded) */}
              <div className={`player-media-slot ${isExpanded ? "is-expanded" : ""}`}>
                {embedUrl ? (
                  <iframe
                    ref={iframeRef}
                    key={`yt-dock-${current.id}`}
                    src={embedUrl}
                    title={current.title}
                    onLoad={handleIframeLoad}
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                ) : (
                  <div className="tape-thumb-empty" style={{ padding: isExpanded ? "1.5rem" : "0.25rem" }}>
                    <Radio size={isExpanded ? 26 : 14} opacity={0.5} />
                    {isExpanded && (
                      <>
                        <span>Stream pending</span>
                        <a
                          href={current.url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-glass btn-sm"
                          style={{ marginTop: "0.5rem" }}
                        >
                          Open YouTube <ExternalLink size={13} />
                        </a>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Compact Bottom-Right Controls OR Expanded Modal Bar */}
              <div className="player-bar-row">
                <div className="player-info">
                  <p className="player-title">{current.title}</p>
                  <div className="player-sub">
                    <div
                      className={`player-mini-wave ${isPlaying && !current.placeholder ? "playing" : ""}`}
                      aria-hidden="true"
                    >
                      {[0, 1, 2, 3, 4].map((i) => (
                        <span key={i} style={{ animationDelay: `${i * 120}ms` }} />
                      ))}
                    </div>
                    <span>
                      {current.placeholder
                        ? "Pending"
                        : isPlaying
                          ? "Playing"
                          : "Paused"}
                    </span>
                  </div>
                </div>

                <div className="player-controls">
                  {!current.placeholder && (
                    <button
                      type="button"
                      className="player-icon-btn primary"
                      onClick={handleTogglePlay}
                      aria-label={isPlaying ? "Pause playback" : "Resume playback"}
                    >
                      {isPlaying ? <Pause size={15} /> : <Play size={15} style={{ marginLeft: 1 }} />}
                    </button>
                  )}

                  {!current.placeholder && isExpanded && (
                    <div className="player-volume-wrap">
                      <button
                        type="button"
                        className="player-icon-btn"
                        onClick={toggleMute}
                        aria-label={muted ? "Unmute" : "Mute"}
                      >
                        {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={muted ? 0 : volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                        aria-label="Volume"
                      />
                    </div>
                  )}

                  {!current.placeholder && isExpanded && (
                    <label className="quality-select-wrap" title="Preferred playback quality">
                      <Settings size={13} />
                      <select
                        value={quality}
                        onChange={(e) => handleQualityChange(e.target.value)}
                        aria-label="Video quality"
                        className="quality-select"
                      >
                        {QUALITY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {isExpanded && (
                    <a
                      href={current.url}
                      target="_blank"
                      rel="noreferrer"
                      className="player-icon-btn"
                      aria-label="Open on YouTube"
                    >
                      <ExternalLink size={15} />
                    </a>
                  )}

                  {!isExpanded && (
                    <>
                      <button
                        type="button"
                        className="player-icon-btn"
                        onClick={toggleExpanded}
                        aria-label="Expand player"
                        title="Expand video"
                      >
                        <Maximize2 size={14} />
                      </button>
                      <button
                        type="button"
                        className="player-icon-btn"
                        onClick={close}
                        aria-label="Close player"
                        title="Close player"
                      >
                        <X size={15} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
