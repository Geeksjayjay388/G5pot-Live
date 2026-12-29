import type { Episode, G5Event, Product } from "./types";

/** Marked placeholders only — replace in Admin / Supabase. Invent no content. */
export const PLACEHOLDER_EPISODES: Episode[] = [
  "Tea Teas Tuesday live",
  "Super Sato live",
  "Tbt Thursday live",
].map((title, i) => ({
  id: `placeholder-${i}`,
  title: `${title} [placeholder — live import pending]`,
  publishedAt: "",
  thumbnail: "",
  url: "https://youtube.com/@hhthepriest",
  placeholder: true,
}));

export const PLACEHOLDER_EVENTS: G5Event[] = [
  { id: "evt-placeholder-1", title: "[PLACEHOLDER] Next live show", date: "TBA", venue: "[PLACEHOLDER venue]", status: "upcoming", placeholder: true },
  { id: "evt-placeholder-2", title: "[PLACEHOLDER] Past show", date: "TBA", venue: "[PLACEHOLDER venue]", status: "past", placeholder: true },
];

export const PLACEHOLDER_PRODUCTS: Product[] = [
  { id: "prod-placeholder-1", name: "[PLACEHOLDER] G5POT Tee", priceKes: 0, sizes: ["S", "M", "L", "XL"], placeholder: true },
  { id: "prod-placeholder-2", name: "[PLACEHOLDER] G5POT Hoodie", priceKes: 0, sizes: ["S", "M", "L", "XL"], placeholder: true },
  { id: "prod-placeholder-3", name: "[PLACEHOLDER] G5POT Cap", priceKes: 0, sizes: ["One size"], placeholder: true },
];

export const SCHEDULE = [
  { day: "Monday", show: "Man Day Monday", time: "[PLACEHOLDER time]" },
  { day: "Tuesday", show: "Tea Teas Tuesday", time: "[PLACEHOLDER time]" },
  { day: "Thursday", show: "Tbt Thursday", time: "[PLACEHOLDER time]" },
  { day: "Friday", show: "Furahiday", time: "[PLACEHOLDER time]" },
  { day: "Saturday", show: "Super Sato", time: "[PLACEHOLDER time]" },
];
