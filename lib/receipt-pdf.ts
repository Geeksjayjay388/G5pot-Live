import type { CartItem, OrderStatus, PaymentMethod } from "@/lib/types";

export interface PrintableOrderReceipt {
  receiptNo: string;
  createdAt: string;
  customerName: string;
  phone: string;
  email: string;
  deliveryNote: string;
  items: CartItem[];
  totalKes: number;
  paymentMethod?: PaymentMethod;
  paymentReference?: string;
  paymentStatus?: OrderStatus;
}

async function loadBrandLogoDataUrl(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Logo load failed"));
      img.src = "/assets/aistudio/gspot_Final_d6f6d91e.png";
    });

    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || 400;
    canvas.height = img.naturalHeight || 173;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0);
    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = frame.data;

    // Strip black background so the white brand mark floats cleanly on dark headers
    for (let i = 0; i < data.length; i += 4) {
      const lum = Math.max(data[i], data[i + 1], data[i + 2]);
      if (lum < 22) {
        data[i + 3] = 0;
      } else if (lum < 65) {
        data[i + 3] = Math.round(((lum - 22) / 43) * 255);
      }
    }
    ctx.putImageData(frame, 0, 0);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export async function downloadReceiptPdf(receipt: PrintableOrderReceipt): Promise<void> {
  const [{ jsPDF }, logoDataUrl] = await Promise.all([
    import("jspdf"),
    loadBrandLogoDataUrl(),
  ]);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  // Outer bank slip frame
  doc.setDrawColor(210, 206, 198);
  doc.setLineWidth(1);
  doc.rect(margin - 4, margin - 4, contentWidth + 8, pageHeight - margin * 2 + 8);

  // Obsidian Header Band
  const headerHeight = 112;
  doc.setFillColor(11, 11, 11);
  doc.rect(margin, y, contentWidth, headerHeight, "F");

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", margin + 18, y + 14, 88, 38);
  } else {
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("G5POT LIVE", margin + 18, y + 36);
  }

  // Crisp pure white slip label & receipt number
  doc.setTextColor(255, 255, 255);
  doc.setFont("courier", "bold");
  doc.setFontSize(9);
  doc.text("G5POT LIVE · OFFICIAL MERCH ORDER SLIP", margin + 18, y + 70);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(`Receipt ${receipt.receiptNo}`, margin + 18, y + 95);

  const isPod = receipt.paymentMethod === "pay_on_delivery";
  const statusBadgeText =
    receipt.paymentStatus === "paid"
      ? "PAID · CONFIRMED"
      : isPod
        ? "APPROVED · PAY ON DELIVERY"
        : "PAYMENT REF · VERIFYING";

  // Right side badge & timestamp on header
  doc.setFillColor(20, 83, 45);
  doc.roundedRect(pageWidth - margin - 182, y + 18, 164, 22, 3, 3, "F");
  doc.setTextColor(220, 252, 231);
  doc.setFont("courier", "bold");
  doc.setFontSize(7.8);
  doc.text(statusBadgeText, pageWidth - margin - 100, y + 32, {
    align: "center",
  });

  doc.setTextColor(255, 255, 255);
  doc.setFont("courier", "normal");
  doc.setFontSize(8.5);
  doc.text("TRANSACTION TIMESTAMP", pageWidth - margin - 18, y + 70, {
    align: "right",
  });
  doc.setFont("courier", "bold");
  doc.text(
    new Date(receipt.createdAt).toLocaleString("en-KE"),
    pageWidth - margin - 18,
    y + 88,
    { align: "right" },
  );

  y += headerHeight + 20;

  // Section 01: Transaction Details Form Grid
  doc.setFont("courier", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(90, 88, 82);
  doc.text("01 / TRANSACTION & CUSTOMER DETAILS", margin, y);
  y += 8;

  const paymentMethodLabel = isPod
    ? "Pay on Delivery (Approved)"
    : "Payment First (M-Pesa / Transfer)";

  const settlementLabel =
    receipt.paymentStatus === "paid"
      ? "Paid · Verified"
      : isPod
        ? "Pay on Delivery · Due at Handover"
        : "Payment Submitted · Verifying";

  const metaFields: Array<[string, string]> = [
    ["REFERENCE NO.", receipt.receiptNo],
    ["PAYMENT METHOD", paymentMethodLabel],
    ["CUSTOMER NAME", receipt.customerName],
    ["PHONE / M-PESA", receipt.phone],
    ["SETTLEMENT STATUS", settlementLabel],
  ];
  if (receipt.paymentReference) {
    metaFields.push(["PAYMENT REF CODE", receipt.paymentReference]);
  }
  if (receipt.email) metaFields.push(["EMAIL ADDRESS", receipt.email]);
  if (receipt.deliveryNote) metaFields.push(["DELIVERY / NOTE", receipt.deliveryNote]);

  const cols = 2;
  const cellW = contentWidth / cols;
  const cellH = 38;
  const rowsCount = Math.ceil(metaFields.length / cols);

  doc.setDrawColor(218, 214, 206);
  doc.setFillColor(252, 251, 248);
  doc.rect(margin, y, contentWidth, rowsCount * cellH, "FD");

  for (let idx = 0; idx < metaFields.length; idx++) {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = margin + col * cellW;
    const cy = y + row * cellH;

    doc.setDrawColor(228, 224, 216);
    doc.rect(cx, cy, cellW, cellH, "S");

    const [label, value] = metaFields[idx];
    doc.setFont("courier", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(105, 102, 95);
    doc.text(label, cx + 10, cy + 14);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(14, 14, 14);
    const clipped = doc.splitTextToSize(value, cellW - 20);
    doc.text(clipped[0] || "", cx + 10, cy + 29);
  }

  y += rowsCount * cellH + 22;

  // Section 02: Itemized Ledger Table
  doc.setFont("courier", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(90, 88, 82);
  doc.text("02 / ITEMIZED ORDER SCHEDULE", margin, y);
  y += 8;

  const drawTableHeader = () => {
    doc.setFillColor(242, 240, 234);
    doc.setDrawColor(200, 196, 188);
    doc.rect(margin, y, contentWidth, 24, "FD");
    doc.setFont("courier", "bold");
    doc.setFontSize(8);
    doc.setTextColor(35, 35, 35);
    doc.text("ITEM DESCRIPTION", margin + 10, y + 15);
    doc.text("SIZE", margin + 270, y + 15);
    doc.text("QTY", margin + 335, y + 15);
    doc.text("UNIT", margin + 408, y + 15, { align: "right" });
    doc.text("AMOUNT", pageWidth - margin - 10, y + 15, { align: "right" });
    y += 24;
  };

  drawTableHeader();

  for (let i = 0; i < receipt.items.length; i++) {
    const item = receipt.items[i];
    const nameLines = doc.splitTextToSize(item.name, 245);
    const rowHeight = Math.max(30, nameLines.length * 14 + 14);

    if (y + rowHeight > pageHeight - 170) {
      doc.addPage();
      y = margin;
      drawTableHeader();
    }

    doc.setFillColor(i % 2 === 1 ? 250 : 255, i % 2 === 1 ? 249 : 255, i % 2 === 1 ? 246 : 255);
    doc.setDrawColor(225, 222, 215);
    doc.rect(margin, y, contentWidth, rowHeight, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(14, 14, 14);
    doc.text(nameLines, margin + 10, y + 18);

    doc.setFont("courier", "normal");
    doc.setFontSize(9);
    doc.setTextColor(65, 63, 58);
    doc.text(item.size, margin + 270, y + 18);
    doc.text(`x${item.qty}`, margin + 335, y + 18);
    doc.text(`KES ${item.priceKes.toLocaleString()}`, margin + 408, y + 18, {
      align: "right",
    });

    doc.setFont("courier", "bold");
    doc.setTextColor(11, 11, 11);
    doc.text(
      `KES ${(item.qty * item.priceKes).toLocaleString()}`,
      pageWidth - margin - 10,
      y + 18,
      { align: "right" },
    );

    y += rowHeight;
  }

  // Settlement Summary Box
  if (y + 140 > pageHeight - margin) {
    doc.addPage();
    y = margin;
  }

  y += 14;
  doc.setFillColor(11, 11, 11);
  doc.rect(margin, y, contentWidth, 42, "F");
  doc.setFont("courier", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(215, 212, 206);
  doc.text("TOTAL AMOUNT DUE", margin + 14, y + 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  doc.text(
    `KES ${receipt.totalKes.toLocaleString()}`,
    pageWidth - margin - 14,
    y + 26,
    { align: "right" },
  );

  y += 60;

  // Barcode verification strip
  const barWidths = [2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 2, 3, 1, 2];
  let bx = margin;
  let barIdx = 0;
  doc.setFillColor(14, 14, 14);
  while (bx < pageWidth - margin - 8) {
    const w = barWidths[barIdx % barWidths.length];
    if (barIdx % 2 === 0) {
      doc.rect(bx, y, w, 22, "F");
    }
    bx += w + 1.5;
    barIdx++;
  }

  y += 38;
  doc.setFont("courier", "bold");
  doc.setFontSize(8);
  doc.setTextColor(70, 68, 62);
  doc.text(`AUTH REF: ${receipt.receiptNo}  ·  G5POT LIVE TREASURY`, margin, y);

  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(75, 73, 66);
  const footerNote = isPod
    ? `Pay on Delivery is enabled for this approved account. Keep reference ${receipt.receiptNo} ready when your order arrives.`
    : `Payment-first order recorded (${receipt.paymentReference || receipt.receiptNo}). G5POT LIVE will verify payment and confirm dispatch.`;
  const wrappedFooter = doc.splitTextToSize(footerNote, contentWidth);
  doc.text(wrappedFooter, margin, y);

  doc.save(`G5POT-Receipt-${receipt.receiptNo}.pdf`);
}
