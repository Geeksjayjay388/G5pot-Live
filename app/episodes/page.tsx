import { getEpisodes } from "@/lib/youtube";
import EpisodesArchive from "@/components/EpisodesArchive";

export const revalidate = 3600;
export const metadata = { title: "Episodes — G5POT LIVE" };

export default async function EpisodesPage() {
  const episodes = await getEpisodes(15);

  return (
    <>
      <header className="page-header">
        <p className="eyebrow">02 · Media Archive</p>
        <h1>Episodes</h1>
        <p className="page-lead">
          Full broadcasts pulled newest-first from{" "}
          <a
            href="https://youtube.com/@hhthepriest"
            target="_blank"
            rel="noreferrer"
            style={{ textDecoration: "underline", textUnderlineOffset: "3px" }}
          >
            @hhthepriest
          </a>
          . Select any episode to open the full-page player, or send it to the mini dock while browsing the station.
        </p>
      </header>

      <EpisodesArchive episodes={episodes} />
    </>
  );
}
