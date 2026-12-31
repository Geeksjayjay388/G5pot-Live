import type { Episode, G5Event, Product } from "./types";

/** Weekly G5POT LIVE broadcast lineup (no unverified clock times or placeholder tags). */
export const SCHEDULE = [
  { day: "Monday", show: "Man Day Monday", time: "Weekly Broadcast" },
  { day: "Tuesday", show: "Tea Teas Tuesday", time: "Weekly Broadcast" },
  { day: "Thursday", show: "Tbt Thursday", time: "Weekly Broadcast" },
  { day: "Friday", show: "Furahiday", time: "Weekly Broadcast" },
  { day: "Saturday", show: "Super Sato", time: "Weekly Broadcast" },
];

/** Default studio edition imagery matched cleanly against live product names. */
export function matchProductImage(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("hoodie") || n.includes("sweat") || n.includes("pullover") || n.includes("jacket")) {
    return "/images/merch-hoodie.jpg";
  }
  if (n.includes("cap") || n.includes("hat") || n.includes("beanie")) {
    return "/images/merch-cap.jpg";
  }
  if (n.includes("tee") || n.includes("shirt") || n.includes("top")) {
    return "/images/merch-tee.jpg";
  }
  return "/images/studio-atmosphere.jpg";
}

/** Studio core merch shown until products are added in Admin. */
export const FEATURED_EDITIONS: Product[] = [
  { id: "edition-tee", name: "G5POT Studio Tee", priceKes: 0, sizes: ["S", "M", "L", "XL"], image: "/images/merch-tee.jpg" },
  { id: "edition-hoodie", name: "G5POT Heavyweight Hoodie", priceKes: 0, sizes: ["S", "M", "L", "XL"], image: "/images/merch-hoodie.jpg" },
  { id: "edition-cap", name: "G5POT Broadcast Cap", priceKes: 0, sizes: ["One Size"], image: "/images/merch-cap.jpg" },
];

/** Kept empty so pages never display fake placeholder episodes or events. */
export const PLACEHOLDER_EPISODES: Episode[] = [];
export const PLACEHOLDER_EVENTS: G5Event[] = [];
export const PLACEHOLDER_PRODUCTS: Product[] = FEATURED_EDITIONS;
