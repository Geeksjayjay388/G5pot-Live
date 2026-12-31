import { NextResponse } from "next/server";
import { isEmail, isNonEmptyString, sanitizeText } from "@/lib/validation";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { getSupabaseServerPublic } from "@/lib/supabase";

export async function POST(req: Request) {
  if (!rateLimit(clientKey(req, "rsvp"), 8, 60_000)) {
    return NextResponse.json({ error: "Too many RSVP attempts. Please wait a minute." }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  if (!body || !isNonEmptyString(body.eventId, 100) || !isNonEmptyString(body.name, 100) || !isEmail(body.email)) {
    return NextResponse.json({ error: "Please enter a valid full name and email address." }, { status: 400 });
  }

  const row = {
    event_id: sanitizeText(body.eventId, 100),
    name: sanitizeText(body.name, 100),
    email: String(body.email).trim().toLowerCase().slice(0, 254),
  };

  const supabase = getSupabaseServerPublic();
  if (!supabase) {
    return NextResponse.json({ error: "RSVP service is temporarily unavailable." }, { status: 503 });
  }

  const { error } = await supabase.from("rsvps").insert(row);
  if (error) {
    return NextResponse.json(
      { error: "Could not save your RSVP right now. Please try again shortly." },
      { status: 500 },
    );
  }

  const ref = `RSV-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  return NextResponse.json({ ok: true, stored: true, reference: ref });
}
