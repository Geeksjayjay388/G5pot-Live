import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { readCatalogMeta } from "@/lib/catalog-meta";
import type { Product } from "@/lib/types";
import ProductDetailClient from "@/components/ProductDetailClient";

export const revalidate = 0;

async function fetchProductById(id: string): Promise<{
  product: Product | null;
  related: Product[];
}> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { product: null, related: [] };

  try {
    const client = createClient(url, anon, { auth: { persistSession: false } });

    const [meta, res] = await Promise.all([
      readCatalogMeta(),
      client
        .from("products")
        .select("id, name, description, price_kes, sizes, active, image_url")
        .eq("id", id)
        .eq("active", true)
        .maybeSingle(),
    ]);

    let row = res.data as Record<string, unknown> | null;
    let err = res.error;

    if (err && (err.message.includes("image_url") || err.message.includes("description"))) {
      const cols = ["id", "name", "price_kes", "sizes", "active"];
      if (!err.message.includes("image_url")) cols.push("image_url");
      if (!err.message.includes("description")) cols.push("description");

      const fb1 = await client
        .from("products")
        .select(cols.join(", "))
        .eq("id", id)
        .eq("active", true)
        .maybeSingle();
      row = fb1.data as Record<string, unknown> | null;
      err = fb1.error;

      if (err && (err.message.includes("image_url") || err.message.includes("description"))) {
        const fb2 = await client
          .from("products")
          .select("id, name, price_kes, sizes, active")
          .eq("id", id)
          .eq("active", true)
          .maybeSingle();
        row = fb2.data as Record<string, unknown> | null;
        err = fb2.error;
      }
    }

    if (err || !row) {
      return { product: null, related: [] };
    }

    const mapRow = (r: Record<string, unknown>): Product => {
      const rowId = String(r.id);
      const prMeta = meta.products[rowId];
      const dbImg =
        typeof r.image_url === "string" && r.image_url.trim()
          ? r.image_url.trim()
          : undefined;
      const metaImg =
        typeof prMeta?.imageUrl === "string" && prMeta.imageUrl.trim()
          ? prMeta.imageUrl.trim()
          : undefined;
      const dbDesc =
        typeof r.description === "string" && r.description.trim()
          ? r.description.trim()
          : undefined;
      const metaDesc =
        typeof prMeta?.description === "string" && prMeta.description.trim()
          ? prMeta.description.trim()
          : undefined;

      return {
        id: rowId,
        name: String(r.name ?? ""),
        description: dbDesc || metaDesc,
        priceKes: Number(r.price_kes) || 0,
        sizes:
          Array.isArray(r.sizes) && r.sizes.length > 0
            ? (r.sizes as string[])
            : ["One Size"],
        image: dbImg || metaImg,
      };
    };

    const product = mapRow(row);

    const relRes = await client
      .from("products")
      .select("id, name, description, price_kes, sizes, active, image_url")
      .eq("active", true)
      .neq("id", id)
      .order("created_at", { ascending: false })
      .limit(3);

    let relRows = relRes.data as Record<string, unknown>[] | null;
    let relErr = relRes.error;
    if (relErr && (relErr.message.includes("image_url") || relErr.message.includes("description"))) {
      const fb = await client
        .from("products")
        .select("id, name, price_kes, sizes, active")
        .eq("active", true)
        .neq("id", id)
        .order("created_at", { ascending: false })
        .limit(3);
      relRows = fb.data as Record<string, unknown>[] | null;
      relErr = fb.error;
    }

    const related: Product[] =
      !relErr && Array.isArray(relRows) ? relRows.map(mapRow) : [];

    return { product, related };
  } catch {
    return { product: null, related: [] };
  }
}

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const { product } = await fetchProductById(decodeURIComponent(params.id));
  if (!product) {
    return {
      title: "Product Not Found — G5POT LIVE",
      description: "Browse official G5POT LIVE studio apparel and merchandise.",
    };
  }
  return {
    title: `${product.name} — G5POT LIVE Shop`,
    description:
      product.description ||
      `${product.name} — Official G5POT LIVE merchandise. Order directly online.`,
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const decodedId = decodeURIComponent(params.id);
  const { product, related } = await fetchProductById(decodedId);

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} related={related} />;
}
