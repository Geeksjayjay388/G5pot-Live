import { NextResponse } from "next/server";
import { containsLink, isNonEmptyString, sanitizeText } from "@/lib/validation";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { getSupabaseServer } from "@/lib/supabase";

/** Moderated studio chat: slow-mode (1 msg / 5s / IP) + link-spam blocked. */
export async function POST(req: Request) {
  if (!rateLimit(clientKey(req, "chat"), 1, 5_000)) {
    return NextResponse.json({ error: "Slow mode — wait a few seconds." }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  if (!body || !isNonEmptyString(body.name, 40) || !isNonEmptyString(body.text, 280)) {
    return NextResponse.json({ error: "Invalid message." }, { status: 400 });
  }
  if (containsLink(body.text)) {
    return NextResponse.json({ error: "Links are not allowed in studio chat." }, { status: 400 });
  }
  const message = {
    name: sanitizeText(body.name, 40),
    text: sanitizeText(body.text, 280),
    at: new Date().toISOString(),
  };
  const supabase = getSupabaseServer();
  let persisted = false;
  if (supabase) {
    const { error } = await supabase.from("chat_messages").insert({ name: message.name, text: message.text });
    if (error) return NextResponse.json({ error: "Could not save message." }, { status: 500 });
    persisted = true;
  }
  return NextResponse.json({ ok: true, persisted, message });
}
