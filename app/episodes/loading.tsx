export default function EpisodesLoading() {
  return (
    <>
      <header className="page-header">
        <p className="eyebrow">02 · Media Archive</p>
        <h1>Episodes</h1>
        <p className="page-lead">Tuning in the latest broadcasts...</p>
      </header>

      <div className="episode-featured glass ep-skel-featured" aria-hidden="true">
        <div className="ep-skel-block" style={{ aspectRatio: "16 / 9" }} />
        <div style={{ padding: "1.6rem", display: "grid", gap: "0.9rem", alignContent: "center" }}>
          <div className="ep-skel-line" style={{ width: "36%" }} />
          <div className="ep-skel-line" style={{ width: "84%", height: 28 }} />
          <div className="ep-skel-line" style={{ width: "58%" }} />
        </div>
      </div>

      <div className="grid-3" style={{ marginTop: "2rem" }} aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="tape-card glass">
            <div className="ep-skel-block" style={{ aspectRatio: "16 / 9" }} />
            <div style={{ padding: "1.15rem", display: "grid", gap: "0.6rem" }}>
              <div className="ep-skel-line" style={{ width: "42%" }} />
              <div className="ep-skel-line" style={{ width: "90%", height: 20 }} />
              <div className="ep-skel-line" style={{ width: "62%" }} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
