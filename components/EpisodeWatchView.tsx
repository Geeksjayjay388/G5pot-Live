"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  Share2,
  Check,
  Loader2,
  Radio,
  PictureInPicture2,
  Settings,
} from "lucide-react";
import type { Episode } from "@/lib/types";
import { usePlayer } from "./PlayerContext";
import EpisodeTape from "./EpisodeTape";

const QUALITY_OPTIONS = [
  { value: "default", label: "Auto" },
  { value: "hd1080", label: "1080p" },
  { value: "hd720", label: "720p" },
  { value: "large", label: "480p" },
  { value: "medium", label: "360p" },
] as const;

const QUALITY_STORAGE_KEY = "g5pot-video-quality";

export default function EpisodeWatchView({
  episode,
  upNext,
  episodeNumber,
}: {
  episode: Episode;
  upNext: Episode[];
  episodeNumber?: number;
}) {
  const { current, play, setExpanded, close } = usePlayer();
  const [origin, setOrigin] = useState("");
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [quality, setQuality] = useState<string>("default");
  const [initialQuality, setInitialQuality] = useState<string>("default");
  const iframeRef = useRef<HTMLIFrameElement>(null);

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

  // Avoid double audio if this same episode was already playing in the mini dock
  useEffect(() => {
    if (current?.id === episode.id) {
      close();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [episode.id]);

  // Lock initialQuality only when switching to a different episode so live quality changes never reload the iframe
  useEffect(() => {
    setIframeLoaded(false);
    setInitialQuality(quality);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [episode.id]);

  function applyQuality(targetQuality: string) {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({ event: "command", func: "setPlaybackQualityRange", args: [targetQuality, targetQuality] }),
        "*",
      );
      win.postMessage(
        JSON.stringify({ event: "command", func: "setPlaybackQuality", args: [targetQuality] }),
        "*",
      );
    } catch {
      // Ignore postMessage issues in restricted sandboxes
    }
  }

  function handleQualityChange(nextQuality: string) {
    setQuality(nextQuality);
    try {
      localStorage.setItem(QUALITY_STORAGE_KEY, nextQuality);
    } catch {
      // Ignore storage errors
    }
    if (iframeLoaded) {
      applyQuality(nextQuality);
    }
  }

  function handleIframeLoad() {
    setIframeLoaded(true);
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: "listening", id: `watch-${episode.id}` }), "*");
      win.postMessage(JSON.stringify({ event: "command", func: "playVideo", args: [] }), "*");
      if (quality !== "default") {
        applyQuality(quality);
      }
    } catch {
      // Ignore postMessage issues in restricted sandboxes
    }
  }

  async function handleShare() {
    const shareUrl = typeof window !== "undefined" ? window.location.href : episode.url;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be restricted in some sandboxes
    }
  }

  function sendToMiniDock() {
    setExpanded(false);
    play(episode);
  }

  const dateLabel = episode.publishedAt
    ? new Date(episode.publishedAt).toLocaleDateString("en-KE", {
        dateStyle: "long",
      })
    : "Schedule pending";

  const embedUrl = `https://www.youtube.com/embed/${episode.id}?autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1${
    initialQuality !== "default" ? `&vq=${encodeURIComponent(initialQuality)}` : ""
  }${origin ? `&origin=${encodeURIComponent(origin)}` : ""}`;

  return (
    <div className="watch-page">
      {/* Top navigation row */}
      <div className="watch-topbar">
        <Link href="/episodes" className="watch-back-link">
          <ArrowLeft size={15} />
          Back to Episodes
        </Link>

        <div className="tape-meta-row">
          {typeof episodeNumber === "number" && (
            <>
              <span>EP {String(episodeNumber).padStart(2, "0")}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="status-inline status-live" style={{ fontSize: "0.66rem" }}>
            <i className="status-live-dot" aria-hidden="true" style={{ width: 6, height: 6 }} />
            Watch Page
          </span>
        </div>
      </div>

      {/* Full-width 16:9 cinema broadcast stage */}
      <section className="watch-stage glass-strong" aria-label={episode.title}>
        {episode.placeholder ? (
          <div className="tape-thumb-empty" style={{ gap: "0.75rem" }}>
            <Radio size={32} opacity={0.5} />
            <span>Preview unavailable for placeholder episode</span>
            <a
              href={episode.url}
              target="_blank"
              rel="noreferrer"
              className="btn btn-glass btn-sm"
            >
              Open Channel <ExternalLink size={13} />
            </a>
          </div>
        ) : (
          <>
            {!iframeLoaded && (
              <div className="tape-loading-layer" aria-hidden="true">
                <Loader2 size={28} className="spin-icon" color="#f2f0eb" />
                <span className="eyebrow">Tuning Broadcast...</span>
              </div>
            )}
            <iframe
              key={`yt-watch-${episode.id}`}
              ref={iframeRef}
              src={embedUrl}
              title={episode.title}
              onLoad={handleIframeLoad}
              className="tape-embed-iframe"
              style={{ opacity: iframeLoaded ? 1 : 0, transition: "opacity 0.25s ease" }}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </>
        )}
      </section>

      {/* Episode details & actions */}
      <header className="watch-details">
        <div className="watch-details-main">
          <div className="tape-meta-row" style={{ marginBottom: "0.6rem" }}>
            <span>@hhthepriest</span>
            <span aria-hidden="true">·</span>
            <time dateTime={episode.publishedAt || undefined}>{dateLabel}</time>
          </div>
          <h1>{episode.title}</h1>
          <p className="watch-desc">
            Streaming directly inside G5POT LIVE via YouTube. You can request a quality preset below (or override anytime using the gear icon inside the player).
          </p>
        </div>

        <div className="watch-actions">
          {!episode.placeholder && (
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
          {!episode.placeholder && (
            <button
              type="button"
              className="btn btn-glass btn-sm"
              onClick={sendToMiniDock}
            >
              <PictureInPicture2 size={14} />
              Mini Dock
            </button>
          )}
          <button
            type="button"
            className="btn btn-glass btn-sm"
            onClick={handleShare}
          >
            {copied ? <Check size={14} /> : <Share2 size={14} />}
            {copied ? "Link Copied" : "Share"}
          </button>
          <a
            href={episode.url}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary btn-sm"
          >
            YouTube <ExternalLink size={13} />
          </a>
        </div>
      </header>

      {/* Up Next / More Broadcasts */}
      {upNext.length > 0 && (
        <section className="section watch-upnext">
          <div className="section-head">
            <div>
              <p className="eyebrow">Continue Watching</p>
              <h2 style={{ marginTop: "0.35rem" }}>Up Next</h2>
            </div>
            <Link href="/episodes" className="section-link">
              Full Archive
            </Link>
          </div>

          <div className="grid-3">
            {upNext.map((ep, i) => (
              <EpisodeTape key={ep.id} episode={ep} index={i} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
