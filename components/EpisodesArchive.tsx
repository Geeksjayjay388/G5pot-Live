"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Play, X, Search, Radio, ExternalLink, PictureInPicture2 } from "lucide-react";
import type { Episode } from "@/lib/types";
import { usePlayer } from "./PlayerContext";
import EpisodeTape from "./EpisodeTape";
import { Reveal, StaggerGroup, StaggerItem } from "./MotionPrimitives";

export default function EpisodesArchive({ episodes }: { episodes: Episode[] }) {
  const { current, isPlaying, play, setExpanded } = usePlayer();
  const [query, setQuery] = useState("");
  const [featuredErr, setFeaturedErr] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return episodes;
    return episodes.filter((ep) => ep.title.toLowerCase().includes(q));
  }, [episodes, query]);

  const featured = !query.trim() ? filtered[0] : null;
  const archive = featured ? filtered.slice(1) : filtered;
  const featuredActive = featured ? current?.id === featured.id : false;
  const featuredHref = featured ? `/episodes/${encodeURIComponent(featured.id)}` : "/episodes";

  function sendFeaturedToDock() {
    if (!featured) return;
    setExpanded(false);
    play(featured);
  }

  return (
    <>
      <div className="episode-toolbar">
        <p className="eyebrow">
          Showing {filtered.length} of {episodes.length} · Full-Page Broadcasts
        </p>

        <div className="search-box">
          <Search size={15} />
          <input
            type="search"
            placeholder="Search episodes..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search episodes"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              style={{
                position: "absolute",
                right: "0.75rem",
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--grey)",
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Featured Latest Episode — links directly to full-page watch route */}
      {featured && (
        <Reveal>
          <article
            className={`episode-featured glass ${featuredActive ? "tape-card-playing" : ""}`}
            style={{ marginBottom: "2.5rem" }}
          >
            <div className="episode-featured-media">
              {featured.thumbnail && !featuredErr ? (
                <img
                  src={featured.thumbnail}
                  alt={featured.title}
                  referrerPolicy="no-referrer"
                  className="tape-thumb"
                  onError={() => setFeaturedErr(true)}
                />
              ) : (
                <div className="tape-thumb-empty">
                  <Radio size={28} opacity={0.45} />
                  <span>Featured Broadcast</span>
                </div>
              )}
              <div className="tape-thumb-scrim" aria-hidden="true" />
              <Link
                href={featuredHref}
                className="tape-play-overlay"
                aria-label={`Watch featured episode: ${featured.title}`}
              >
                <span className="tape-play-circle" style={{ width: 66, height: 66 }}>
                  <Play size={22} fill="currentColor" style={{ marginLeft: 3 }} />
                </span>
              </Link>
            </div>

            <div className="episode-featured-body">
              <div>
                <div className="tape-meta-row">
                  {featuredActive ? (
                    <span className="status-inline status-live" style={{ fontSize: "0.64rem" }}>
                      <i className="status-live-dot" aria-hidden="true" style={{ width: 6, height: 6 }} />
                      {isPlaying ? "In Dock" : "Loaded"}
                    </span>
                  ) : (
                    <span>Latest Broadcast</span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>EP 01</span>
                  {featured.publishedAt && (
                    <>
                      <span aria-hidden="true">·</span>
                      <time dateTime={featured.publishedAt}>
                        {new Date(featured.publishedAt).toLocaleDateString("en-KE", {
                          dateStyle: "medium",
                        })}
                      </time>
                    </>
                  )}
                </div>
                <Link href={featuredHref} className="tape-title-btn">
                  <h2>{featured.title}</h2>
                </Link>
                <p
                  style={{
                    color: "#b8b5ae",
                    marginTop: "0.85rem",
                    fontSize: "0.94rem",
                    maxWidth: "46ch",
                  }}
                >
                  Powered by YouTube (@hhthepriest) and streamed on its own dedicated G5POT LIVE watch page. Press play for the full-page player, or send it to the mini dock while browsing.
                </p>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.9rem" }}>
                <Link href={featuredHref} className="btn btn-primary">
                  <Play size={14} fill="currentColor" />
                  Play Episode
                </Link>

                {featured.placeholder ? (
                  <a
                    href={featured.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-glass"
                  >
                    YouTube <ExternalLink size={13} />
                  </a>
                ) : (
                  <button
                    type="button"
                    className="btn btn-glass"
                    onClick={sendFeaturedToDock}
                  >
                    <PictureInPicture2 size={14} />
                    Mini Dock
                  </button>
                )}
              </div>
            </div>
          </article>
        </Reveal>
      )}

      {/* Editorial Archive Grid */}
      {archive.length > 0 ? (
        <StaggerGroup className="grid-3">
          {archive.map((ep, i) => (
            <StaggerItem key={ep.id}>
              <EpisodeTape
                episode={ep}
                index={featured ? i + 1 : i}
              />
            </StaggerItem>
          ))}
        </StaggerGroup>
      ) : (
        <div className="notice" style={{ textAlign: "center", padding: "3rem 1.5rem" }}>
          No episodes matched &ldquo;{query}&rdquo;.{" "}
          <button
            type="button"
            onClick={() => setQuery("")}
            style={{ textDecoration: "underline", color: "var(--white)", marginLeft: "0.25rem" }}
          >
            Clear search
          </button>
        </div>
      )}
    </>
  );
}
