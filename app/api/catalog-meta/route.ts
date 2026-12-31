import { NextRequest, NextResponse } from "next/server";
import { readCatalogMeta, writeCatalogMeta } from "@/lib/catalog-meta";
import { requireAdminCaller } from "@/lib/supabase-auth-server";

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
  const auth = await requireAdminCaller(req);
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
  const auth = await requireAdminCaller(req);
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
