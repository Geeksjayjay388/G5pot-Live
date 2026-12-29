import { NextResponse } from "next/server";
import { isEmail, isNonEmptyString, sanitizeText } from "@/lib/validation";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { getSupabaseServer } from "@/lib/supabase";

const TYPES = ["Booking", "Sponsorship", "Other"];

export async function POST(req: Request) {
  if (!rateLimit(clientKey(req, "booking"), 5, 60_000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  if (
    !body || !isNonEmptyString(body.name, 100) || !isEmail(body.email) ||
    !TYPES.includes(body.type) || !isNonEmptyString(body.message, 2000)
  ) {
    return NextResponse.json({ error: "Invalid message." }, { status: 400 });
  }
  const row = {
    name: sanitizeText(body.name, 100), email: body.email,
    type: body.type, message: sanitizeText(body.message, 2000),
  };
  const supabase = getSupabaseServer();
  if (supabase) {
    const { error } = await supabase.from("messages").insert(row);
    if (error) return NextResponse.json({ error: "Could not save message." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, persisted: Boolean(supabase), stored: Boolean(supabase) });
}
