import { notFound } from "next/navigation";
import { getEpisodes } from "@/lib/youtube";
import type { Episode } from "@/lib/types";
import EpisodeWatchView from "@/components/EpisodeWatchView";

export const revalidate = 3600;

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{6,20}$/;

export async function generateMetadata({ params }: { params: { id: string } }) {
  const episodes = await getEpisodes(15);
  const found = episodes.find((e) => e.id === params.id);
  return {
    title: found ? `${found.title} — G5POT LIVE` : "Watch Broadcast — G5POT LIVE",
  };
}

export default async function EpisodeWatchPage({
  params,
}: {
  params: { id: string };
}) {
  const id = params.id;
  if (!id || (!VIDEO_ID_RE.test(id) && !id.startsWith("placeholder-"))) {
    notFound();
  }

  const episodes = await getEpisodes(15);
  const matchIdx = episodes.findIndex((e) => e.id === id);

  let episode: Episode;
  let episodeNumber: number | undefined;

  if (matchIdx >= 0) {
    episode = episodes[matchIdx];
    episodeNumber = matchIdx + 1;
  } else {
    // Allow direct playback for any valid YouTube video ID outside the latest 15 RSS entries
    if (!VIDEO_ID_RE.test(id)) notFound();
    episode = {
      id,
      title: "G5POT LIVE Broadcast",
      publishedAt: "",
      thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      url: `https://www.youtube.com/watch?v=${id}`,
    };
  }

  const upNext = episodes.filter((e) => e.id !== episode.id).slice(0, 6);

  return (
    <EpisodeWatchView
      episode={episode}
      upNext={upNext}
      episodeNumber={episodeNumber}
    />
  );
}
