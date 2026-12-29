"use client";
import type { Episode } from "@/lib/types";
import { usePlayer } from "./PlayerContext";

/** Episode as a tape on a shelf. */
export default function EpisodeTape({ episode, index }: { episode: Episode; index: number }) {
  const { play } = usePlayer();
  return (
    <article className="tape">
      <span className="tape-no">TAPE {String(index + 1).padStart(2, "0")}</span>
      {episode.thumbnail ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={episode.thumbnail} alt="" loading="lazy" className="tape-thumb" />
      ) : (
        <div className="tape-thumb tape-thumb-empty">[PLACEHOLDER art]</div>
      )}
      <h3>{episode.title}</h3>
      {episode.publishedAt && (
        <time dateTime={episode.publishedAt}>
          {new Date(episode.publishedAt).toLocaleDateString("en-KE", { dateStyle: "medium" })}
        </time>
      )}
      <button onClick={() => play(episode)}>▶ Play tape</button>
    </article>
  );
}
