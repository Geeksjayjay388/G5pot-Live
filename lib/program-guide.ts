import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { ProgramSlot } from "@/lib/types";

export const DEFAULT_PROGRAM_GUIDE: ProgramSlot[] = [
  { id: "slot-mon", day: "Monday", show: "Man Day Monday", time: "Weekly Broadcast", format: "live" },
  { id: "slot-tue", day: "Tuesday", show: "Tea Teas Tuesday", time: "Weekly Broadcast", format: "live" },
  { id: "slot-thu", day: "Thursday", show: "Tbt Thursday", time: "Weekly Broadcast", format: "live" },
  { id: "slot-fri", day: "Friday", show: "Furahiday", time: "Weekly Broadcast", format: "live" },
  { id: "slot-sat", day: "Saturday", show: "Super Sato", time: "Weekly Broadcast", format: "live" },
];

export const VALID_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const STORE_DIR = path.join(process.cwd(), ".uploads");
const STORE_PATH = path.join(STORE_DIR, "program-guide.json");

export function sanitizeSlotLink(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  // Allow plain 11-char YouTube video IDs -> route to internal /episodes/<id> player
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return `/episodes/${trimmed}`;
  }

  // Allow internal app routes
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed.slice(0, 300);
  }

  // Allow strictly https/http URLs (block javascript:, data:, etc.)
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    return "";
  }
  return "";
}

export function normalizeProgramSlots(input: unknown): ProgramSlot[] {
  if (!Array.isArray(input)) return [];
  const out: ProgramSlot[] = [];

  for (let i = 0; i < input.length && out.length < 21; i++) {
    const row = input[i] as Record<string, unknown> | null;
    if (!row || typeof row !== "object") continue;

    const rawDay = typeof row.day === "string" ? row.day.trim() : "";
    const day =
      VALID_DAYS.find((d) => d.toLowerCase() === rawDay.toLowerCase()) ??
      (rawDay.slice(0, 20) || "Monday");

    const show = typeof row.show === "string" ? row.show.trim().slice(0, 80) : "";
    if (!show) continue;

    const time = typeof row.time === "string" ? row.time.trim().slice(0, 60) : "";
    const format: "live" | "recorded" = row.format === "recorded" ? "recorded" : "live";
    const linkUrl = sanitizeSlotLink(row.linkUrl ?? row.link_url);
    const id =
      typeof row.id === "string" && /^[A-Za-z0-9_-]{2,64}$/.test(row.id.trim())
        ? row.id.trim()
        : `slot-${i + 1}-${day.toLowerCase().slice(0, 3)}`;

    out.push({
      id,
      day,
      show,
      time: time || (format === "recorded" ? "Pre-Recorded" : "Weekly Broadcast"),
      format,
      linkUrl: linkUrl || undefined,
    });
  }

  return out;
}

export async function readProgramGuide(): Promise<ProgramSlot[]> {
  // 1. Prefer Supabase `public.program_guide` when table exists
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anon) {
    try {
      const client = createClient(url, anon, { auth: { persistSession: false } });
      const { data, error } = await client
        .from("program_guide")
        .select("id, day, show, time_label, format, link_url, sort_order")
        .order("sort_order", { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = normalizeProgramSlots(
          data.map((r: Record<string, unknown>) => ({
            id: r.id,
            day: r.day,
            show: r.show,
            time: r.time_label,
            format: r.format,
            linkUrl: r.link_url,
          })),
        );
        if (mapped.length > 0) return mapped;
      }
    } catch {
      // Table not migrated yet; fall back cleanly to local store/defaults
    }
  }

  // 2. Local server store fallback
  try {
    const raw = await readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as { items?: unknown };
    const normalized = normalizeProgramSlots(parsed.items);
    if (normalized.length > 0) return normalized;
  } catch {
    // Use defaults
  }

  return DEFAULT_PROGRAM_GUIDE;
}

export async function writeProgramGuideLocal(items: ProgramSlot[]): Promise<void> {
  await mkdir(STORE_DIR, { recursive: true });
  await writeFile(
    STORE_PATH,
    JSON.stringify({ items, updatedAt: new Date().toISOString() }, null, 2),
    "utf8",
  );
}
