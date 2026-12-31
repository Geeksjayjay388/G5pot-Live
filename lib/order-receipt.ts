import type { PrintableOrderReceipt } from "@/lib/receipt-pdf";

export const CART_STORAGE_KEY = "g5pot-cart-v1";
export const LATEST_RECEIPT_STORAGE_KEY = "g5pot-latest-receipt-v1";
export const RECEIPT_ANIMATE_KEY = "g5pot-receipt-animate-v1";

export function generateReceiptNo(): string {
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `G5-${year}-${suffix}`;
}

export function savePendingReceipt(receipt: PrintableOrderReceipt): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LATEST_RECEIPT_STORAGE_KEY, JSON.stringify(receipt));
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify([]));
    sessionStorage.setItem(RECEIPT_ANIMATE_KEY, receipt.receiptNo);
  } catch {
    // Ignore storage access errors
  }
}

export function loadLatestReceipt(): PrintableOrderReceipt | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LATEST_RECEIPT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PrintableOrderReceipt;
    if (!parsed || typeof parsed.receiptNo !== "string" || !Array.isArray(parsed.items)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function consumeReceiptAnimateFlag(receiptNo: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const pending = sessionStorage.getItem(RECEIPT_ANIMATE_KEY);
    if (pending === receiptNo) {
      sessionStorage.removeItem(RECEIPT_ANIMATE_KEY);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
