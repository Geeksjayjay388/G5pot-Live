import { createClient } from "@supabase/supabase-js";
import type { Episode } from "./types";

const HANDLE = (process.env.NEXT_PUBLIC_YOUTUBE_HANDLE ?? "@hhthepriest").trim();
// Verified channel ID for @hhthepriest — avoids slow 1MB HTML scrape on every cold request.
const KNOWN_CHANNEL_IDS: Record<string, string> = {
  "@hhthepriest": "UC01_KgouqKFB0wDDlVFRajQ",
};

const RSS_TTL_MS = 5 * 60 * 1000; // 5 minutes
const DB_TTL_MS = 30 * 1000; // 30 seconds (admin edits appear fast)

interface DbEpisodeRow {
  id: string;
  title: string;
  published_at: string | null;
  hidden?: boolean | null;
}

// Process-level memory caches for instant episode loading & stale-while-revalidate
let cachedChannelId: string | null = null;
let cachedYt: { at: number; episodes: Episode[] } | null = null;
let ytInflight: Promise<Episode[]> | null = null;

let cachedDb: { at: number; rows: DbEpisodeRow[] } | null = null;
let dbInflight: Promise<DbEpisodeRow[]> | null = null;

async function resolveChannelId(): Promise<string | null> {
  if (process.env.YOUTUBE_CHANNEL_ID) return process.env.YOUTUBE_CHANNEL_ID;
  const known = KNOWN_CHANNEL_IDS[HANDLE.toLowerCase()];
  if (known) return known;
  if (cachedChannelId) return cachedChannelId;

  try {
    const res = await fetch(`https://www.youtube.com/${HANDLE}`, {
      headers: { "user-agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(4500),
      next: { revalidate: 86400 },
    });
    const html = await res.text();
    const m = html.match(/"channelId":"(UC[\w-]+)"/) ?? html.match(/channel\/(UC[\w-]+)/);
    if (m?.[1]) cachedChannelId = m[1];
    return m?.[1] ?? null;
  } catch {
    return null;
  }
}

function parseRss(xml: string): Episode[] {
  const entries = xml.split("<entry>").slice(1);
  return entries
    .map((e) => {
      const id = e.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1] ?? "";
      const title = e.match(/<title>([^<]+)<\/title>/)?.[1] ?? "Untitled";
      const publishedAt = e.match(/<published>([^<]+)<\/published>/)?.[1] ?? "";
      return {
        id,
        title: title.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"'),
        publishedAt,
        thumbnail: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "",
        url: id ? `https://www.youtube.com/watch?v=${id}` : `https://youtube.com/${HANDLE}`,
      };
    })
    .filter((e) => e.id);
}

async function refreshYouTubeFeed(): Promise<Episode[]> {
  if (ytInflight) return ytInflight;
  ytInflight = (async () => {
    try {
      const channelId = await resolveChannelId();
      if (!channelId) return cachedYt?.episodes ?? [];
      const res = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
        {
          signal: AbortSignal.timeout(4500),
          cache: "no-store",
        },
      );
      if (!res.ok) return cachedYt?.episodes ?? [];
      const eps = parseRss(await res.text()).sort((a, b) =>
        b.publishedAt.localeCompare(a.publishedAt),
      );
      if (eps.length > 0) {
        cachedYt = { at: Date.now(), episodes: eps };
      }
      return cachedYt?.episodes ?? eps;
    } catch {
      return cachedYt?.episodes ?? [];
    } finally {
      ytInflight = null;
    }
  })();
  return ytInflight;
}

async function refreshDbOverrides(): Promise<DbEpisodeRow[]> {
  if (dbInflight) return dbInflight;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return [];

  dbInflight = (async () => {
    try {
      const client = createClient(url, anon, { auth: { persistSession: false } });
      const { data, error } = await client
        .from("episodes")
        .select("*")
        .order("published_at", { ascending: false, nullsFirst: false });
      if (error || !Array.isArray(data)) return cachedDb?.rows ?? [];
      cachedDb = { at: Date.now(), rows: data as DbEpisodeRow[] };
      return cachedDb.rows;
    } catch {
      return cachedDb?.rows ?? [];
    } finally {
      dbInflight = null;
    }
  })();
  return dbInflight;
}

async function fetchDbOverrides(): Promise<DbEpisodeRow[]> {
  if (cachedDb) {
    if (Date.now() - cachedDb.at > DB_TTL_MS) {
      // Serve cached immediately and refresh in background
      void refreshDbOverrides();
    }
    return cachedDb.rows;
  }
  return refreshDbOverrides();
}

/** Raw YouTube RSS feed without DB overrides (cached in memory for instant loads). */
export async function getRawYouTubeEpisodes(limit = 15): Promise<Episode[]> {
  if (cachedYt) {
    if (Date.now() - cachedYt.at > RSS_TTL_MS) {
      // Serve stale instantly while refreshing in background
      void refreshYouTubeFeed();
    }
    return cachedYt.episodes.slice(0, limit);
  }
  const eps = await refreshYouTubeFeed();
  return eps.slice(0, limit);
}

/** Clear DB override cache so admin edits reflect right away if triggered on server. */
export function invalidateEpisodesCache() {
  cachedDb = null;
}

/**
 * Public episodes list, newest first.
 * Merges cached YouTube RSS uploads with Supabase `public.episodes` overrides.
 */
export async function getEpisodes(limit = 15): Promise<Episode[]> {
  const [ytEps, dbRows] = await Promise.all([getRawYouTubeEpisodes(20), fetchDbOverrides()]);
  const overrides = new Map<string, DbEpisodeRow>();
  for (const row of dbRows) overrides.set(row.id, row);

  const merged = new Map<string, Episode>();

  for (const ep of ytEps) {
    const ov = overrides.get(ep.id);
    if (ov?.hidden) continue;
    merged.set(ep.id, {
      ...ep,
      title: ov?.title || ep.title,
      publishedAt: ov?.published_at || ep.publishedAt,
    });
  }

  for (const row of dbRows) {
    if (row.hidden) continue;
    if (!merged.has(row.id)) {
      merged.set(row.id, {
        id: row.id,
        title: row.title,
        publishedAt: row.published_at ?? "",
        thumbnail: `https://i.ytimg.com/vi/${row.id}/hqdefault.jpg`,
        url: `https://www.youtube.com/watch?v=${row.id}`,
      });
    }
  }

  return Array.from(merged.values())
    .sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""))
    .slice(0, limit);
}
