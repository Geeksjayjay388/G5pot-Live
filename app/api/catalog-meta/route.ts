import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { readCatalogMeta, writeCatalogMeta } from "@/lib/catalog-meta";

async function verifyAdmin(req: NextRequest): Promise<{ ok: true } | { ok: false; res: NextResponse }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return {
      ok: false,
      res: NextResponse.json({ error: "Supabase environment not configured." }, { status: 500 }),
    };
  }

  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return { ok: false, res: NextResponse.json({ error: "Unauthorized." }, { status: 401 }) };
  }

  const authed = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userErr } = await authed.auth.getUser(token);
  if (userErr || !userData?.user) {
    return { ok: false, res: NextResponse.json({ error: "Invalid session." }, { status: 401 }) };
  }

  const { data: profile, error: profErr } = await authed
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (profErr || profile?.role !== "admin") {
    return { ok: false, res: NextResponse.json({ error: "Admin access required." }, { status: 403 }) };
  }

  return { ok: true };
}

function sanitizeImageUrl(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("/api/media/") ||
    trimmed.startsWith("/images/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  ) {
    return trimmed.slice(0, 600);
  }
  return undefined;
}

export async function GET() {
  const store = await readCatalogMeta();
  return NextResponse.json(store, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return auth.res;

  try {
    const body = (await req.json()) as {
      kind?: unknown;
      id?: unknown;
      imageUrl?: unknown;
      description?: unknown;
    };

    const kind = body.kind;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id || id.length > 100 || (kind !== "product" && kind !== "event")) {
      return NextResponse.json({ error: "Invalid item metadata payload." }, { status: 400 });
    }

    const store = await readCatalogMeta();
    const cleanImage = sanitizeImageUrl(body.imageUrl);

    if (kind === "product") {
      const prev = store.products[id] ?? {};
      const nextDesc =
        typeof body.description === "string"
          ? body.description.trim().slice(0, 1200)
          : prev.description;
      store.products[id] = {
        imageUrl: cleanImage !== undefined ? cleanImage : prev.imageUrl ?? null,
        description: nextDesc ?? "",
        updatedAt: new Date().toISOString(),
      };
    } else {
      const prev = store.events[id] ?? {};
      store.events[id] = {
        imageUrl: cleanImage !== undefined ? cleanImage : prev.imageUrl ?? null,
        updatedAt: new Date().toISOString(),
      };
    }

    await writeCatalogMeta(store);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not save item metadata." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return auth.res;

  try {
    const body = (await req.json()) as { kind?: unknown; id?: unknown };
    const kind = body.kind;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id || (kind !== "product" && kind !== "event")) {
      return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    }

    const store = await readCatalogMeta();
    if (kind === "product") delete store.products[id];
    if (kind === "event") delete store.events[id];
    await writeCatalogMeta(store);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not delete metadata." }, { status: 500 });
  }
}
