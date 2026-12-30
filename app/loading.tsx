import BrandLogo from "@/components/BrandLogo";

export default function Loading() {
  return (
    <div className="broadcast-loader broadcast-loader-inline" role="status" aria-label="Loading broadcast">
      <div className="broadcast-loader-ring" aria-hidden="true" />
      <div className="broadcast-loader-core">
        <p className="broadcast-loader-kicker">
          <span>G5POT</span>
          <span aria-hidden="true">·</span>
          <span>Tuning Signal</span>
        </p>

        <div className="broadcast-loader-logo" aria-hidden="true">
          <BrandLogo className="brand-logo-loader" alt="" />
        </div>

        <div className="broadcast-loader-eq" aria-hidden="true">
          {Array.from({ length: 11 }).map((_, i) => {
            const isCenter = i === 5 || i === 4 || i === 6;
            return (
              <span
                key={i}
                className={isCenter ? "eq-red" : undefined}
                style={{ animationDelay: `${Math.abs(i - 5) * 85}ms` }}
              />
            );
          })}
        </div>

        <div className="broadcast-loader-track" aria-hidden="true">
          <span className="broadcast-loader-bar broadcast-loader-bar-css" />
        </div>
      </div>
    </div>
  );
}
