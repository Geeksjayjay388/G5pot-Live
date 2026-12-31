import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export interface AdminEmailEntry {
  email: string;
  note?: string;
  addedBy?: string;
  addedAt: string;
}

interface AdminEmailsStoreData {
  admins: AdminEmailEntry[];
}

const STORE_DIR = path.join(process.cwd(), ".uploads");
const STORE_PATH = path.join(STORE_DIR, "admin-emails.json");

export async function readAdminEmailsStore(): Promise<AdminEmailsStoreData> {
  try {
    const raw = await readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<AdminEmailsStoreData>;
    return {
      admins: Array.isArray(parsed.admins) ? parsed.admins : [],
    };
  } catch {
    return { admins: [] };
  }
}

export async function writeAdminEmailsStore(data: AdminEmailsStoreData): Promise<void> {
  await mkdir(STORE_DIR, { recursive: true });
  await writeFile(STORE_PATH, JSON.stringify(data, null, 2), "utf8");
}

export function isEmailInAdminStore(
  store: AdminEmailsStoreData,
  email: string | null | undefined,
): boolean {
  if (!email) return false;
  const target = email.trim().toLowerCase();
  return store.admins.some((a) => a.email.trim().toLowerCase() === target);
}
