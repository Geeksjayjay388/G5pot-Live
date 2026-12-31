import { NextResponse } from "next/server";
import { getChannelBroadcastStatus, type ChannelBroadcastStatus } from "@/lib/youtube";

export const dynamic = "force-dynamic";

export type LiveStatus = ChannelBroadcastStatus;

export async function GET() {
  const data = await getChannelBroadcastStatus();
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
