import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export interface ProductMetaEntry {
  imageUrl?: string | null;
  description?: string;
  updatedAt?: string;
}

export interface EventMetaEntry {
  imageUrl?: string | null;
  updatedAt?: string;
}

export interface CatalogMetaStore {
  products: Record<string, ProductMetaEntry>;
  events: Record<string, EventMetaEntry>;
}

const META_DIR = path.join(process.cwd(), ".uploads");
const META_PATH = path.join(META_DIR, "catalog-meta.json");

export async function readCatalogMeta(): Promise<CatalogMetaStore> {
  try {
    const raw = await readFile(META_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<CatalogMetaStore>;
    return {
      products:
        parsed && typeof parsed.products === "object" && parsed.products
          ? parsed.products
          : {},
      events:
        parsed && typeof parsed.events === "object" && parsed.events
          ? parsed.events
          : {},
    };
  } catch {
    return { products: {}, events: {} };
  }
}

export async function writeCatalogMeta(store: CatalogMetaStore): Promise<void> {
  await mkdir(META_DIR, { recursive: true });
  await writeFile(META_PATH, JSON.stringify(store, null, 2), "utf8");
}
