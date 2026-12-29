import { NextResponse } from "next/server";
import { isEmail, isNonEmptyString, sanitizeText } from "@/lib/validation";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { getSupabaseServer } from "@/lib/supabase";

export async function POST(req: Request) {
  if (!rateLimit(clientKey(req, "rsvp"), 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  if (!body || !isNonEmptyString(body.eventId, 100) || !isNonEmptyString(body.name, 100) || !isEmail(body.email)) {
    return NextResponse.json({ error: "Invalid RSVP." }, { status: 400 });
  }
  const row = { event_id: body.eventId, name: sanitizeText(body.name, 100), email: body.email };
  const supabase = getSupabaseServer();
  if (supabase) {
    const { error } = await supabase.from("rsvps").insert(row);
    if (error) return NextResponse.json({ error: "Could not save RSVP." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, persisted: Boolean(supabase), stored: Boolean(supabase) });
}
