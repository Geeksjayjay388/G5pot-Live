"use client";
import { usePlayer } from "./PlayerContext";

/**
 * Persistent player dock with live waveform. Follows you across pages.
 * Embed fix (YouTube Error 153): explicit referrerPolicy so the embedder
 * identity is sent; playsinline for mobile; YouTube fallback link always present.
 */
export default function PlayerDock() {
  const { current, close } = usePlayer();
  if (!current) return null;
  return (
    <div className="player-dock" role="region" aria-label="Now playing">
      <div className="player-video">
        {!current.placeholder && (
          <iframe
            src={`https://www.youtube.com/embed/${current.id}?autoplay=1&playsinline=1&rel=0`}
            title={current.title}
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        )}
      </div>
      <div className="player-meta">
        <div className="waveform" aria-hidden="true">
          {Array.from({ length: 24 }).map((_, i) => (
            <span key={i} style={{ animationDelay: `${i * 70}ms` }} />
          ))}
        </div>
        <p className="player-title">{current.title}</p>
        <div className="player-actions">
          <a href={current.url} target="_blank" rel="noreferrer">YouTube ↗</a>
          <button onClick={close} aria-label="Close player">✕</button>
        </div>
      </div>
    </div>
  );
}
