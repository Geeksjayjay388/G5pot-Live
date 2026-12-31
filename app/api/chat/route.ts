import { NextResponse } from "next/server";
import { containsLink, isNonEmptyString, sanitizeText } from "@/lib/validation";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { getSupabaseServerPublic } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/** Load latest persisted studio chat messages. */
export async function GET() {
  const supabase = getSupabaseServerPublic();
  if (!supabase) return NextResponse.json({ messages: [] });
  const { data, error } = await supabase
    .from("chat_messages")
    .select("name, text, created_at")
    .order("created_at", { ascending: false })
    .limit(40);
  if (error || !Array.isArray(data)) return NextResponse.json({ messages: [] });
  return NextResponse.json({
    messages: data
      .slice()
      .reverse()
      .map((m) => ({ name: m.name, text: m.text, at: m.created_at })),
  });
}

/** Moderated studio chat: slow-mode (1 msg / 5s / IP) + link-spam blocked. */
export async function POST(req: Request) {
  if (!rateLimit(clientKey(req, "chat"), 1, 5_000)) {
    return NextResponse.json({ error: "Slow mode — wait a few seconds before sending again." }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  if (!body || !isNonEmptyString(body.name, 40) || !isNonEmptyString(body.text, 280)) {
    return NextResponse.json({ error: "Enter a display name and message." }, { status: 400 });
  }
  if (containsLink(body.text)) {
    return NextResponse.json({ error: "Links are not allowed in studio chat." }, { status: 400 });
  }
  const message = {
    name: sanitizeText(body.name, 40),
    text: sanitizeText(body.text, 280),
    at: new Date().toISOString(),
  };
  const supabase = getSupabaseServerPublic();
  if (supabase) {
    await supabase.from("chat_messages").insert({ name: message.name, text: message.text });
  }
  return NextResponse.json({ ok: true, message });
}
