import { getEpisodes } from "@/lib/data";
import EpisodeTape from "@/components/EpisodeTape";

export const revalidate = 3600;
export const metadata = { title: "Episodes — G5POT LIVE" };

export default async function EpisodesPage() {
  const episodes = await getEpisodes(15);
  return (
    <>
      <p className="eyebrow">CH 02 · Tapes on a shelf</p>
      <h1 style={{ fontSize: "clamp(3rem,10vw,6rem)" }}>Episodes</h1>
      <p>From <a href="https://youtube.com/@hhthepriest" target="_blank" rel="noreferrer">@hhthepriest</a>, newest first.</p>
      <section className="section">
        <div className="grid">
          {episodes.map((ep, i) => <EpisodeTape key={ep.id} episode={ep} index={i} />)}
        </div>
      </section>
    </>
  );
}
