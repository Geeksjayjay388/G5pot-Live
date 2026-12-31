import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const HANDLE = (process.env.NEXT_PUBLIC_YOUTUBE_HANDLE ?? "@hhthepriest").trim();
const DEFAULT_CHANNEL_ID = "UC01_KgouqKFB0wDDlVFRajQ";
const CACHE_TTL_MS = 30 * 1000;

export interface LiveStatus {
  live: boolean;
  videoId: string | null;
  title: string | null;
  url: string;
  handle: string;
  checkedAt: string;
}

let cachedStatus: { at: number; data: LiveStatus } | null = null;
let inflight: Promise<LiveStatus> | null = null;

async function checkYouTubeLive(): Promise<LiveStatus> {
  const channelId = process.env.YOUTUBE_CHANNEL_ID || DEFAULT_CHANNEL_ID;
  const fallbackUrl = `https://www.youtube.com/${HANDLE}`;

  try {
    const res = await fetch(`https://www.youtube.com/channel/${channelId}/live`, {
      headers: { "user-agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
      redirect: "follow",
    });

    if (!res.ok) {
      return {
        live: false,
        videoId: null,
        title: null,
        url: fallbackUrl,
        handle: HANDLE,
        checkedAt: new Date().toISOString(),
      };
    }

    const html = await res.text();
    const isLiveNow = /"isLiveNow":true/.test(html);
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? "";
    const watchMatch = canonical.match(/watch\?v=([A-Za-z0-9_-]{11})/);
    const videoId = watchMatch?.[1] ?? null;

    if (isLiveNow && videoId) {
      const rawTitle = html.match(/<meta property="og:title" content="([^"]+)"/)?.[1] ?? "Live Broadcast";
      const title = rawTitle
        .replace(/&amp;/g, "&")
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"');
      return {
        live: true,
        videoId,
        title,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        handle: HANDLE,
        checkedAt: new Date().toISOString(),
      };
    }

    return {
      live: false,
      videoId: null,
      title: null,
      url: fallbackUrl,
      handle: HANDLE,
      checkedAt: new Date().toISOString(),
    };
  } catch {
    return (
      cachedStatus?.data ?? {
        live: false,
        videoId: null,
        title: null,
        url: fallbackUrl,
        handle: HANDLE,
        checkedAt: new Date().toISOString(),
      }
    );
  }
}

export async function GET() {
  if (cachedStatus && Date.now() - cachedStatus.at < CACHE_TTL_MS) {
    return NextResponse.json(cachedStatus.data);
  }
  if (!inflight) {
    inflight = checkYouTubeLive()
      .then((data) => {
        cachedStatus = { at: Date.now(), data };
        return data;
      })
      .finally(() => {
        inflight = null;
      });
  }
  const data = await inflight;
  return NextResponse.json(data);
}
