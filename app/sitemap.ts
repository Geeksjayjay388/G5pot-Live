import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://g5pot-live.vercel.app").replace(/\/+$/, "");
  return ["", "/episodes", "/events", "/exclusive", "/live", "/shop", "/about", "/privacy", "/terms"].map((p) => ({
    url: `${base}${p}`,
    changeFrequency: "weekly" as const,
  }));
}
