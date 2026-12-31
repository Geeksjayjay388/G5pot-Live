import { NextResponse } from "next/server";
import { getEpisodes, getRawYouTubeEpisodes } from "@/lib/youtube";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("raw") === "1";
  const episodes = raw ? await getRawYouTubeEpisodes(15) : await getEpisodes(15);
  return NextResponse.json({ episodes });
}
