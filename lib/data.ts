import { getSupabasePublic } from "./supabase";
import { PLACEHOLDER_EVENTS, PLACEHOLDER_PRODUCTS } from "./placeholders";
import { getEpisodes as getYouTubeEpisodes } from "./youtube";
import type { Episode, G5Event, Product } from "./types";

/**
 * Server-side reads. Supabase first when configured (public tables, RLS
 * public-read policies, publishable key); graceful fallback to the existing
 * YouTube import / marked placeholders when not configured, empty, or erroring.
 * Never throws — pages must render without a database.
 */

interface EpisodeRow { id: string; title: string; published_at: string | null; thumbnail: string | null; url: string | null; }
interface EventRow { id: string; title: string; starts_at: string | null; venue: string | null; status: string; }
interface ProductRow { id: string; name: string; price_kes: number; sizes: string[] | null; }

export async function getEpisodes(limit = 15): Promise<Episode[]> {
  const supabase = getSupabasePublic();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("episodes")
        .select("id,title,published_at,thumbnail,url")
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(limit);
      if (!error && data && data.length > 0) {
        return (data as EpisodeRow[]).map((r) => ({
          id: r.id,
          title: r.title,
          publishedAt: r.published_at ?? "",
          thumbnail: r.thumbnail ?? `https://i.ytimg.com/vi/${r.id}/hqdefault.jpg`,
          url: r.url ?? `https://www.youtube.com/watch?v=${r.id}`,
        }));
      }
    } catch { /* fall through to YouTube */ }
  }
  return getYouTubeEpisodes(limit);
}

export async function getEvents(): Promise<G5Event[]> {
  const supabase = getSupabasePublic();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("events")
        .select("id,title,starts_at,venue,status")
        .order("starts_at", { ascending: true, nullsFirst: false });
      if (!error && data && data.length > 0) {
        return (data as EventRow[]).map((r) => ({
          id: r.id,
          title: r.title,
          date: r.starts_at
            ? new Date(r.starts_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })
            : "TBA",
          venue: r.venue ?? "TBA",
          status: r.status === "past" ? "past" : "upcoming",
        }));
      }
    } catch { /* fall through to placeholders */ }
  }
  return PLACEHOLDER_EVENTS;
}

export async function getProducts(): Promise<Product[]> {
  const supabase = getSupabasePublic();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("products")
        .select("id,name,price_kes,sizes")
        .eq("active", true)
        .order("created_at", { ascending: true });
      if (!error && data && data.length > 0) {
        return (data as ProductRow[]).map((r) => ({
          id: r.id, name: r.name, priceKes: r.price_kes, sizes: r.sizes ?? [],
        }));
      }
    } catch { /* fall through to placeholders */ }
  }
  return PLACEHOLDER_PRODUCTS;
}
