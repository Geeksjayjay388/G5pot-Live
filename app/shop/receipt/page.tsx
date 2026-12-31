"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Printer,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import {
  consumeReceiptAnimateFlag,
  loadLatestReceipt,
} from "@/lib/order-receipt";
import { downloadReceiptPdf, type PrintableOrderReceipt } from "@/lib/receipt-pdf";

export default function ShopReceiptPage() {
  const router = useRouter();
  const prefersReduced = useReducedMotion();

  const [hydrated, setHydrated] = useState(false);
  const [receipt, setReceipt] = useState<PrintableOrderReceipt | null>(null);
  const [completing, setCompleting] = useState(false);
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [savedPdf, setSavedPdf] = useState(false);
  const [receiptStatus, setReceiptStatus] = useState("");

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    const loaded = loadLatestReceipt();
    setReceipt(loaded);

    if (loaded && !prefersReduced && consumeReceiptAnimateFlag(loaded.receiptNo)) {
      setCompleting(true);
      const timer = window.setTimeout(() => {
        setCompleting(false);
      }, 1300);
      setHydrated(true);
      return () => window.clearTimeout(timer);
    }

    setHydrated(true);
  }, [prefersReduced]);

  async function copyReceiptSummary() {
    if (!receipt) return;
    const lines = [
      `G5POT LIVE — OFFICIAL MERCH ORDER SLIP (${receipt.receiptNo})`,
      `Date: ${new Date(receipt.createdAt).toLocaleString("en-KE")}`,
      `Customer: ${receipt.customerName}`,
      `Phone / M-Pesa: ${receipt.phone}`,
      receipt.email ? `Email: ${receipt.email}` : null,
      receipt.deliveryNote ? `Delivery / Note: ${receipt.deliveryNote}` : null,
      "",
      "Items:",
      ...receipt.items.map(
        (i) => `- ${i.name} (${i.size}) x${i.qty} = KES ${(i.qty * i.priceKes).toLocaleString()}`,
      ),
      "",
      `TOTAL DUE: KES ${receipt.totalKes.toLocaleString()}`,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2200);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  }

  async function handleSavePdf() {
    if (!receipt) return;
    setReceiptStatus("");
    try {
      await downloadReceiptPdf(receipt);
      setSavedPdf(true);
      setReceiptStatus(`Saved G5POT-Receipt-${receipt.receiptNo}.pdf to your device.`);
      setTimeout(() => setSavedPdf(false), 2400);
    } catch {
      setReceiptStatus("Could not generate the PDF file. Use Copy Summary instead.");
    }
  }

  function handlePrintReceipt() {
    if (!receipt || typeof window === "undefined") return;
    setReceiptStatus("");

    let printStarted = false;
    const onBeforePrint = () => {
      printStarted = true;
    };
    window.addEventListener("beforeprint", onBeforePrint, { once: true });

    try {
      window.print();
    } catch {
      // Sandboxed iframe blocked print()
    }

    window.setTimeout(async () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      if (!printStarted) {
        try {
          await downloadReceiptPdf(receipt);
          setSavedPdf(true);
          setReceiptStatus(
            `Browser preview blocked the print popup, so G5POT-Receipt-${receipt.receiptNo}.pdf was downloaded instead.`,
          );
          setTimeout(() => setSavedPdf(false), 2400);
        } catch {
          setReceiptStatus("Print popup was blocked in this view. Try Save PDF or Copy Summary.");
        }
      }
    }, 450);
  }

  function handleNewOrder() {
    router.push("/shop");
  }

  return (
    <div className="receipt-page-shell">
      <div className="pdp-topbar no-print">
        <Link href="/shop" className="pdp-back-link">
          <ArrowLeft size={15} />
          <span>Back to Shop</span>
        </Link>
        <span className="eyebrow">06 · G5POT Editions · Order Transaction Slip</span>
      </div>

      {!hydrated ? (
        <section className="order-confirm-stage glass-strong no-print" aria-hidden="true">
          <div className="ep-skel-line" style={{ width: "42%", height: 18 }} />
          <div className="ep-skel-line" style={{ width: "68%", height: 34 }} />
        </section>
      ) : !receipt ? (
        <section className="order-confirm-stage glass-strong no-print">
          <ShoppingBag size={30} color="#f2f0eb" />
          <p className="eyebrow">06 · G5POT Editions</p>
          <h1 style={{ fontSize: "clamp(2rem, 4vw, 2.8rem)", color: "var(--white)" }}>
            No Active Order Receipt
          </h1>
          <p style={{ color: "var(--grey)", maxWidth: "46ch", fontSize: "0.95rem" }}>
            Add items to your bag on the shop page and complete guest checkout to receive your official transaction receipt.
          </p>
          <Link href="/shop" className="btn btn-primary" style={{ marginTop: "0.4rem" }}>
            <ShoppingBag size={14} /> Browse Merch Store
          </Link>
        </section>
      ) : (
        <AnimatePresence mode="wait">
          {completing ? (
            <motion.section
              key="order-completing"
              className="order-confirm-stage glass-strong no-print"
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -10 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              aria-live="polite"
            >
              <div className="confirm-seal-wrap">
                <motion.div
                  className="confirm-halo"
                  initial={{ scale: 0.65, opacity: 0.85 }}
                  animate={{ scale: 1.55, opacity: 0 }}
                  transition={{ duration: 1.15, ease: "easeOut" }}
                />
                <svg className="confirm-check-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                  <motion.circle
                    cx="32"
                    cy="32"
                    r="28"
                    stroke="#f2f0eb"
                    strokeWidth="2.5"
                    initial={{ pathLength: 0, opacity: 0.4 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <motion.path
                    d="M20 33.5L28 41.5L45 24.5"
                    stroke="#ffffff"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.42, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  />
                </svg>
              </div>

              <motion.p
                className="eyebrow"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
              >
                G5POT Editions · Order Recorded
              </motion.p>
              <motion.h1
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.38 }}
                style={{ fontSize: "clamp(1.9rem, 3.8vw, 2.7rem)", color: "var(--white)" }}
              >
                Generating Official Transaction Receipt
              </motion.h1>
              <motion.div
                className="confirm-progress-track"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
              >
                <motion.div
                  className="confirm-progress-fill"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                />
              </motion.div>
            </motion.section>
          ) : (
            <motion.div
              key="official-receipt-wrap"
              className="receipt-page-content"
              initial={{ opacity: 0, y: 22, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <article className="receipt-card bank-receipt-sheet" aria-label="Official transaction receipt">
                {/* Obsidian Top Bank Header with Brand Logo & Crisp White Title */}
                <header className="bank-receipt-header">
                  <div className="bank-receipt-brand-col">
                    <BrandLogo className="brand-logo-receipt" />
                    <p className="bank-receipt-slip-kicker">
                      G5POT LIVE · Official Merch Order Slip
                    </p>
                    <h1 className="bank-receipt-no">
                      Receipt {receipt.receiptNo}
                    </h1>
                  </div>

                  <div className="bank-receipt-status-col">
                    <motion.span
                      className="receipt-stamp receipt-stamp-confirmed mono"
                      initial={{ scale: 0.88, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.16, type: "spring", stiffness: 280, damping: 18 }}
                    >
                      <CheckCircle2 size={13} />{" "}
                      {receipt.paymentMethod === "pay_on_delivery"
                        ? "Approved · Pay on Delivery"
                        : receipt.paymentStatus === "paid"
                          ? "Paid · Order Confirmed"
                          : "Payment Submitted · Verifying"}
                    </motion.span>
                    <div className="bank-receipt-timestamp">
                      <span className="bank-receipt-time-label mono">Transaction Timestamp</span>
                      <span className="bank-receipt-time-val mono">
                        {new Date(receipt.createdAt).toLocaleString("en-KE")}
                      </span>
                    </div>
                  </div>
                </header>

                {/* Crisp White Bank Transaction Slip Body */}
                <div className="bank-receipt-body">
                  <div className="bank-section">
                    <div className="bank-section-bar">
                      <span className="mono">01 / Transaction &amp; Customer Details</span>
                      <span className="bank-verified-inline mono">
                        <ShieldCheck size={13} /> Verified Order Record
                      </span>
                    </div>

                    <div className="bank-meta-grid">
                      <div className="bank-meta-cell">
                        <span className="bank-cell-label mono">Reference No.</span>
                        <span className="bank-cell-value mono">{receipt.receiptNo}</span>
                      </div>
                      <div className="bank-meta-cell">
                        <span className="bank-cell-label mono">Payment Method</span>
                        <span className="bank-cell-value">
                          {receipt.paymentMethod === "pay_on_delivery"
                            ? "Pay on Delivery (Approved Account)"
                            : "Payment First (M-Pesa / Transfer)"}
                        </span>
                      </div>
                      <div className="bank-meta-cell">
                        <span className="bank-cell-label mono">Customer Name</span>
                        <span className="bank-cell-value">{receipt.customerName}</span>
                      </div>
                      <div className="bank-meta-cell">
                        <span className="bank-cell-label mono">Phone / M-Pesa</span>
                        <span className="bank-cell-value mono">{receipt.phone}</span>
                      </div>
                      {receipt.paymentReference && (
                        <div className="bank-meta-cell">
                          <span className="bank-cell-label mono">Payment Ref Code</span>
                          <span className="bank-cell-value mono">{receipt.paymentReference}</span>
                        </div>
                      )}
                      <div className="bank-meta-cell">
                        <span className="bank-cell-label mono">Settlement Status</span>
                        <span className="bank-cell-value">
                          {receipt.paymentStatus === "paid"
                            ? "Paid · Verified"
                            : receipt.paymentMethod === "pay_on_delivery"
                              ? "Pay on Delivery · Due at Handover"
                              : "Payment Submitted · Studio Verifying"}
                        </span>
                      </div>
                      {receipt.email && (
                        <div className="bank-meta-cell">
                          <span className="bank-cell-label mono">Email Address</span>
                          <span className="bank-cell-value">{receipt.email}</span>
                        </div>
                      )}
                      {receipt.deliveryNote && (
                        <div className="bank-meta-cell">
                          <span className="bank-cell-label mono">Delivery / Note</span>
                          <span className="bank-cell-value">{receipt.deliveryNote}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bank-section">
                    <div className="bank-section-bar">
                      <span className="mono">02 / Itemized Order Schedule</span>
                      <span className="mono">
                        {receipt.items.reduce((sum, i) => sum + i.qty, 0)} Item(s)
                      </span>
                    </div>

                    <div className="bank-ledger-table">
                      <div className="bank-ledger-row bank-ledger-head mono">
                        <span>Item Description</span>
                        <span>Size</span>
                        <span>Qty</span>
                        <span style={{ textAlign: "right" }}>Unit</span>
                        <span style={{ textAlign: "right" }}>Amount</span>
                      </div>

                      {receipt.items.map((item, idx) => (
                        <motion.div
                          key={`${item.productId}-${item.size}`}
                          className="bank-ledger-row"
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.08 + idx * 0.05 }}
                        >
                          <div className="bank-ledger-item-name">
                            <strong>{item.name}</strong>
                            <span className="bank-ledger-mobile-meta mono">
                              {item.size} · ×{item.qty} · KES {item.priceKes.toLocaleString()} ea
                            </span>
                          </div>
                          <span className="bank-ledger-col mono">{item.size}</span>
                          <span className="bank-ledger-col mono">×{item.qty}</span>
                          <span className="bank-ledger-col mono" style={{ textAlign: "right" }}>
                            KES {item.priceKes.toLocaleString()}
                          </span>
                          <span className="bank-ledger-amount">
                            KES {(item.qty * item.priceKes).toLocaleString()}
                          </span>
                        </motion.div>
                      ))}
                    </div>
                  </div>

                  <div className="bank-summary-box">
                    <div className="bank-summary-line">
                      <span className="mono">Subtotal</span>
                      <span className="mono">KES {receipt.totalKes.toLocaleString()}</span>
                    </div>
                    <div className="bank-summary-line">
                      <span className="mono">Studio Processing Fee</span>
                      <span className="mono">KES 0</span>
                    </div>
                    <div className="bank-summary-total">
                      <span className="mono">Total Amount Due</span>
                      <strong>KES {receipt.totalKes.toLocaleString()}</strong>
                    </div>
                  </div>

                  <div className="bank-auth-footer">
                    <div className="receipt-barcode-band" aria-hidden="true">
                      <div className="pass-barcode" />
                    </div>
                    <div className="bank-auth-meta mono">
                      <span>AUTH REF: {receipt.receiptNo}</span>
                      <span>G5POT LIVE TREASURY · OFFICIAL SLIP</span>
                    </div>
                    <p className="bank-notice-line">
                      {receipt.paymentMethod === "pay_on_delivery" ? (
                        <>
                          Pay on Delivery is active for this approved account. Keep reference{" "}
                          <strong>{receipt.receiptNo}</strong> ready when your order arrives.
                        </>
                      ) : (
                        <>
                          Payment-first order recorded with code{" "}
                          <strong>{receipt.paymentReference || receipt.receiptNo}</strong>. G5POT LIVE will verify payment and confirm dispatch for{" "}
                          <strong>{receipt.receiptNo}</strong>.
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </article>

              {receiptStatus && (
                <div className="notice notice-ok no-print" role="status">
                  {receiptStatus}
                </div>
              )}

              <div className="receipt-actions-bar no-print">
                <button type="button" className="btn btn-primary" onClick={handleSavePdf}>
                  {savedPdf ? <Check size={14} /> : <Download size={14} />}
                  {savedPdf ? "PDF Downloaded" : "Save PDF"}
                </button>
                <button type="button" className="btn btn-glass" onClick={handlePrintReceipt}>
                  <Printer size={14} />
                  Print
                </button>
                <button type="button" className="btn btn-glass" onClick={copyReceiptSummary}>
                  {copiedReceipt ? <Check size={14} /> : <Copy size={14} />}
                  {copiedReceipt ? "Copied Summary" : "Copy Summary"}
                </button>
                <button type="button" className="btn btn-glass" onClick={handleNewOrder}>
                  <RotateCcw size={14} />
                  New Order
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
