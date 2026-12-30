"use client";
import { useState } from "react";
import Link from "next/link";
import { Play, Radio, ExternalLink, PictureInPicture2 } from "lucide-react";
import type { Episode } from "@/lib/types";
import { usePlayer } from "./PlayerContext";

/**
 * Editorial episode card linking directly to the dedicated full-page
 * watch route (/episodes/[id]).
 */
export default function EpisodeTape({
  episode,
  index,
}: {
  episode: Episode;
  index: number;
}) {
  const { current, isPlaying, play, setExpanded } = usePlayer();
  const [imgError, setImgError] = useState(false);

  const isActive = current?.id === episode.id;
  const watchHref = `/episodes/${encodeURIComponent(episode.id)}`;
  const epNum = String(index + 1).padStart(2, "0");
  const dateLabel = episode.publishedAt
    ? new Date(episode.publishedAt).toLocaleDateString("en-KE", {
        dateStyle: "medium",
      })
    : "Schedule pending";

  function sendToMiniDock() {
    setExpanded(false);
    play(episode);
  }

  return (
    <article className={`tape-card glass ${isActive ? "tape-card-playing" : ""}`}>
      <div className="tape-media-wrap">
        {episode.thumbnail && !imgError ? (
          <img
            src={episode.thumbnail}
            alt={episode.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="tape-thumb"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="tape-thumb-empty">
            <Radio size={22} opacity={0.45} />
            <span>Tape {epNum}</span>
          </div>
        )}
        <div className="tape-thumb-scrim" aria-hidden="true" />
        <Link
          href={watchHref}
          className="tape-play-overlay"
          aria-label={`Watch ${episode.title}`}
        >
          <span className="tape-play-circle">
            <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />
          </span>
        </Link>
      </div>

      <div className="tape-body">
        <div className="tape-meta-row">
          {isActive ? (
            <span className="status-inline status-live" style={{ fontSize: "0.64rem" }}>
              <i className="status-live-dot" aria-hidden="true" style={{ width: 6, height: 6 }} />
              {isPlaying ? "In Dock" : "Loaded"}
            </span>
          ) : (
            <span>EP {epNum}</span>
          )}
          <span aria-hidden="true">·</span>
          <time dateTime={episode.publishedAt || undefined}>{dateLabel}</time>
        </div>

        <Link href={watchHref} className="tape-title-btn">
          <h3>{episode.title}</h3>
        </Link>

        <div className="tape-actions">
          <Link href={watchHref} className="btn btn-glass btn-sm">
            <Play size={12} fill="currentColor" />
            Play Episode
          </Link>

          {episode.placeholder ? (
            <a
              href={episode.url}
              target="_blank"
              rel="noreferrer"
              className="section-link"
              style={{ fontSize: "0.66rem" }}
            >
              YouTube <ExternalLink size={12} />
            </a>
          ) : (
            <button
              type="button"
              className="section-link"
              style={{ fontSize: "0.66rem" }}
              onClick={sendToMiniDock}
              title="Listen in mini dock while browsing"
            >
              Dock <PictureInPicture2 size={12} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
