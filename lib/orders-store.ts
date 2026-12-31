import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CartItem, OrderStatus, PaymentMethod } from "@/lib/types";

export interface PodAllowedUser {
  email: string;
  name?: string;
  note?: string;
  addedAt: string;
}

export interface StoredOrder {
  id: string;
  receiptNo: string;
  userId: string;
  userEmail: string;
  customerName: string;
  phone: string;
  email: string;
  deliveryNote: string;
  items: CartItem[];
  totalKes: number;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentStatus: OrderStatus;
  createdAt: string;
}

export interface OrdersStoreData {
  podUsers: PodAllowedUser[];
  orders: StoredOrder[];
}

const STORE_DIR = path.join(process.cwd(), ".uploads");
const STORE_PATH = path.join(STORE_DIR, "orders-store.json");

export async function readOrdersStore(): Promise<OrdersStoreData> {
  try {
    const raw = await readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<OrdersStoreData>;
    return {
      podUsers: Array.isArray(parsed.podUsers) ? parsed.podUsers : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return { podUsers: [], orders: [] };
  }
}

export async function writeOrdersStore(store: OrdersStoreData): Promise<void> {
  await mkdir(STORE_DIR, { recursive: true });
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

export function isEmailInPodList(store: OrdersStoreData, email: string | null | undefined): boolean {
  if (!email) return false;
  const target = email.trim().toLowerCase();
  return store.podUsers.some((u) => u.email.trim().toLowerCase() === target);
}
