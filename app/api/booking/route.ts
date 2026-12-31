import { NextResponse } from "next/server";
import { isEmail, isNonEmptyString, sanitizeText } from "@/lib/validation";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { getSupabaseServerPublic } from "@/lib/supabase";

const TYPES = ["Booking", "Sponsorship", "Other"];

export async function POST(req: Request) {
  if (!rateLimit(clientKey(req, "booking"), 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  if (
    !body ||
    !isNonEmptyString(body.name, 100) ||
    !isEmail(body.email) ||
    !TYPES.includes(body.type) ||
    !isNonEmptyString(body.message, 2000)
  ) {
    return NextResponse.json({ error: "Please complete all fields with a valid email." }, { status: 400 });
  }

  const row = {
    name: sanitizeText(body.name, 100),
    email: String(body.email).trim().toLowerCase().slice(0, 254),
    type: body.type,
    message: sanitizeText(body.message, 2000),
  };

  const supabase = getSupabaseServerPublic();
  if (!supabase) {
    return NextResponse.json({ error: "Messaging service is temporarily unavailable." }, { status: 503 });
  }

  const { error } = await supabase.from("messages").insert(row);
  if (error) {
    return NextResponse.json(
      { error: "Could not deliver your inquiry right now. Please try again shortly." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, stored: true });
}
