import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient, requireAdminCaller } from "@/lib/supabase-auth-server";
import {
  normalizeProgramSlots,
  readProgramGuide,
  writeProgramGuideLocal,
} from "@/lib/program-guide";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await readProgramGuide();
  return NextResponse.json(
    { items },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminCaller(req);
  if (!auth.ok) return auth.res;

  const body = (await req.json().catch(() => null)) as { items?: unknown } | null;
  const items = normalizeProgramSlots(body?.items);
  if (items.length === 0) {
    return NextResponse.json(
      { error: "Add at least one valid show to the programme guide." },
      { status: 400 },
    );
  }

  // 1. Always save local copy as immediate fallback
  await writeProgramGuideLocal(items);

  // 2. Sync to Supabase `public.program_guide` when migrated (persists across Vercel deployments)
  let syncedToDb = false;
  const dbClient = createServiceRoleClient() ?? auth.caller.authed;
  try {
    const { error: delErr } = await dbClient
      .from("program_guide")
      .delete()
      .not("id", "is", null);

    if (!delErr) {
      const payload = items.map((slot, idx) => ({
        id: slot.id,
        day: slot.day,
        show: slot.show,
        time_label: slot.time || "",
        format: slot.format,
        link_url: slot.linkUrl || "",
        sort_order: idx,
      }));
      const { error: insErr } = await dbClient.from("program_guide").insert(payload);
      if (!insErr) syncedToDb = true;
    }
  } catch {
    // Table optional until schema.sql is re-run
  }

  return NextResponse.json({
    ok: true,
    items,
    syncedToDb,
  });
}
