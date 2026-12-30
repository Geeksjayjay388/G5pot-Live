/**
 * Official G5POT LIVE brand logo.
 * Uses mix-blend-mode: screen so the pure black backing disappears cleanly on dark surfaces;
 * print stylesheets invert it to crisp black-on-white for shop receipts.
 */
export default function BrandLogo({
  className = "",
  alt = "G5POT LIVE — Listen, Watch, Be Part",
}: {
  className?: string;
  alt?: string;
}) {
  return (
    <img
      src="/assets/aistudio/gspot_Final_d6f6d91e.png"
      alt={alt}
      width={1907}
      height={825}
      draggable={false}
      className={`brand-logo ${className}`.trim()}
    />
  );
}
