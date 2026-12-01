import { jsPDF } from "jspdf";
const numericAmount = (p) => (Number(p || 0) / 100).toFixed(2);
const amount = (p) => `INR ${numericAmount(p)}`;
const clean = (v) => String(v ?? "").replace(/[\r\n\t]+/g, " ").slice(0, 180);
const date = (v) => v ? new Date(v).toLocaleString("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
}) : "-";
const colors = {
  navy: "#142b49", ink: "#16253a", muted: "#64748b", teal: "#087f86",
  line: "#dfe6ed", panel: "#f3f6fa", white: "#ffffff",
};
// All coordinates are PDF points; the supplied reference is A4 portrait.
// Unicode values use the browser's font shaping, as in the previous invoice.
function unicodeBlock(value, width, size, bold, color) {
  const scale = 3;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Invoice rendering is unavailable in this browser. Please use an updated browser.");
  const font = `${bold ? "bold " : ""}${size * scale}px sans-serif`;
  ctx.font = font;
  const lines = [];
  let row = "";
  const chars = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value), p => p.segment)
    : Array.from(value);
  for (const ch of chars) {
    if (row && ctx.measureText(row + ch).width > width * scale - 2) { lines.push(row); row = ""; }
    row += ch;
  }
  if (row) lines.push(row);
  const step = Math.ceil(size * scale * 1.35);
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.max(step, lines.length * step);
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = "alphabetic";
  return { canvas, ctx, lines, step, scale, height: canvas.height / scale, width };
}
export function createPaymentInvoice(invoice) {
  if (!invoice?.paymentId || !["paid", "refunded", "partially_refunded", "disputed"].includes(invoice.status))
    throw Error("A verified payment is required to download an invoice.");
  const pdf = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const W = pdf.internal.pageSize.getWidth(), R = W - 40;
  const font = (size, bold = false, color = colors.ink) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size); pdf.setTextColor(color);
  };
  const text = (value, x, y, size = 11, bold = false, color = colors.ink, align = "left") => {
    font(size, bold, color); pdf.text(String(value), x, y, { align });
  };
  const panel = (x, y, w, h, radius, color) => {
    pdf.setFillColor(color); pdf.roundedRect(x, y, w, h, radius, radius, "F");
  };
  const line = (y) => { pdf.setDrawColor(colors.line); pdf.setLineWidth(0.8); pdf.line(40, y, R, y); };
  const prepare = (value, width, size, bold = false, color = colors.ink) => {
    const v = clean(value) || "-";
    if (/[^\x20-\x7e]/.test(v)) {
      const block = unicodeBlock(v, width, size, bold, color);
      return { ...block, size, bold, color };
    }
    font(size, bold, color);
    const lines = pdf.splitTextToSize(v, width);
    return { lines, width, size, bold, color, height: lines.length * size * 1.35 };
  };
  const draw = (block, x, y, align = "left") => {
    if (block.canvas) {
      const { canvas, ctx, lines, step, scale, width, size, height } = block;
      ctx.textAlign = align;
      lines.forEach((s, i) => ctx.fillText(s, align === "right" ? canvas.width - 1 : 0, size * scale + i * step));
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", align === "right" ? x - width : x, y - size, width, height);
    } else {
      block.lines.forEach((s, i) => text(s, x, y + i * block.size * 1.35, block.size, block.bold, block.color, align));
    }
  };
  // Prepare wrapping before placing later sections. Typical invoices follow the
  // reference closely; exceptional long values push subsequent sections down.
  const ref = clean(invoice.invoiceId);
  font(16, true);
  const refSize = pdf.getTextWidth(ref) > 285 ? 10 : 16;
  const refBlock = prepare(ref, 285, refSize, true, colors.navy);
  const dateBlock = prepare(date(invoice.paidAtMs), 205, 12, true);
  const name = prepare(invoice.customerName, 335, 15, true, colors.navy);
  const mobile = prepare(`Mobile: ${clean(invoice.mobileNo) || "-"}`, 335, 11);
  const method = prepare(clean(invoice.paymentMethod).toUpperCase(), 145, 13, true, colors.navy);
  const upi = clean(invoice.paymentMethod).toLowerCase() === "upi"
    ? prepare(clean(invoice.upiId) || "Not available", 145, 10, false, colors.ink) : null;
  const plan = prepare(invoice.planName, 285, 12, true);
  const validity = prepare(`${invoice.durationDays} days`, 75, 11);
  const price = invoice.price;
  const rows = [["Plan amount", amount(price.basePaise)]];
  if (price.discountPaise) rows.push(["Discount", `- ${amount(price.discountPaise)}`]);
  // Historical paid invoices must continue to show the original tax.
  if (price.gstBps > 0 || price.gstPaise > 0) rows.push([`GST (${price.gstBps / 100}%)`, amount(price.gstPaise)]);
  const refund = invoice.refundedPaise ? amount(invoice.refundedPaise) : null;
  const details = [["Invoice reference", ref], ["Order ID", invoice.orderId], ["Payment ID", invoice.paymentId],
    ...(upi ? [["UPI UTR / RRN", typeof invoice.upiRrn === "string" && /^[0-9]{12}$/.test(invoice.upiRrn) ? invoice.upiRrn : "Not available"]] : [])]
    .map(([label, value]) => [label, prepare(value, R - 185, 10)]);
  const headerExtra = Math.max(0, Math.max(refBlock.height, dateBlock.height) - 22);
  const billY = 173 + headerExtra;
  const mobileY = billY + 69 + Math.max(0, name.height - 21);
  const upiLabelY = billY + 46 + method.height + 3;
  const upiValueY = upiLabelY + 13;
  const billH = Math.max(95, mobileY - billY + mobile.height + 11, 46 + method.height + 12,
    upi ? upiValueY - billY + upi.height + 5 : 0);
  const subscriptionY = billY + billH + 33;
  const tableY = subscriptionY + 14;
  const itemY = tableY + 56;
  const itemEnd = itemY + Math.max(17, plan.height, validity.height);
  const sumStart = itemEnd + 25;
  const totalY = sumStart + (rows.length - 1) * 24 + 15;
  const totalEnd = totalY + 61;
  const txY = totalEnd + 37 + (refund ? 24 : 0);
  const txRowsY = txY + 33;
  const txEnd = txRowsY + details.reduce((n, [, b]) => n + Math.max(24, b.height + 8), 0) - 5;
  const noteY = txEnd + 24;
  const footerY = Math.max(744, noteY + (upi ? 50 : 70));
  // Keep the same A4 page for normal and long realistic values. Extra-long
  // records use a taller page instead of clipping or losing information.
  if (footerY + 48 > pdf.internal.pageSize.getHeight() - 35) {
    // jsPDF supports a custom taller receipt; preserve a single complete page.
    pdf.deletePage(1);
    pdf.addPage([W, footerY + 90], "portrait");
  }
  pdf.setFillColor(colors.teal); pdf.rect(0, 0, W, 9, "F");
  text("MLM LIVE", 40, 64, 29, true, colors.navy);
  text(invoice.mode === "test" ? "TEST PAYMENT INVOICE" : "PAYMENT INVOICE", 41, 84, 11, true, colors.muted);
  const badge = invoice.status.replaceAll("_", " ").toUpperCase();
  const badgeColors = invoice.status === "paid" ? ["#e5f5ed", "#137344"] : invoice.status === "disputed" ? ["#fce7e7", "#9f2525"] : ["#fff3d9", "#895b12"];
  font(11, true);
  const badgeW = Math.max(86, pdf.getTextWidth(badge) + 30);
  panel(R - badgeW, 40, badgeW, 27, 14, badgeColors[0]);
  text(badge, R - badgeW / 2, 57, 11, true, badgeColors[1], "center");
  line(103);
  text("INVOICE NO. / REFERENCE", 40, 126, 9, true, colors.muted);
  text("PAYMENT DATE (IST)", R, 126, 9, true, colors.muted, "right");
  draw(refBlock, 40, 148); draw(dateBlock, R, 148, "right");
  panel(40, billY, R - 40, billH, 9, colors.panel);
  text("BILL TO", 54, billY + 22, 9, true, colors.muted);
  text("PAYMENT METHOD", R - 14, billY + 22, 9, true, colors.muted, "right");
  draw(name, 54, billY + 46); draw(mobile, 54, mobileY); draw(method, R - 14, billY + 46, "right");
  if (upi) {
    text("UPI ID", R - 14, upiLabelY, 9, true, colors.muted, "right");
    draw(upi, R - 14, upiValueY, "right");
  }
  text("SUBSCRIPTION DETAILS", 40, subscriptionY, 10, true, colors.navy);
  panel(40, tableY, R - 40, 32, 4, colors.navy);
  text("Description", 52, tableY + 20, 10, true, colors.white);
  text("Validity", 355, tableY + 20, 10, true, colors.white);
  text("Amount (INR)", R - 12, tableY + 20, 10, true, colors.white, "right");
  draw(plan, 52, itemY); draw(validity, 355, itemY);
  text(numericAmount(price.basePaise), R - 12, itemY, 12, false, colors.ink, "right");
  line(itemEnd);
  rows.forEach(([label, value], i) => {
    text(label, 315, sumStart + i * 24);
    text(value, R - 12, sumStart + i * 24, 11, false, colors.ink, "right");
  });
  panel(302, totalY, R - 302, 61, 6, colors.teal);
  text("TOTAL AMOUNT PAID", 315, totalY + 22, 10, true, colors.white);
  const paid = amount(price.totalPaise);
  font(23, true);
  const paidSize = Math.min(23, 220 * 23 / Math.max(220, pdf.getTextWidth(paid)));
  text(paid, R - 12, totalY + 44, paidSize, true, colors.white, "right");
  if (refund) {
    text("Refunded", 315, totalEnd + 18, 11, true);
    text(refund, R - 12, totalEnd + 18, 11, true, colors.ink, "right");
  }
  text("TRANSACTION DETAILS", 40, txY, 10, true, colors.navy);
  line(txY + 11);
  let y = txRowsY;
  for (const [label, block] of details) {
    text(label, 40, y, 10, false, colors.muted); draw(block, 185, y);
    y += Math.max(24, block.height + 8);
  }
  line(txEnd);
  text(invoice.mode === "test" ? "Test transaction. No live service entitlement." : "Payment acknowledgement issued by MLM LIVE.", 40, noteY, 10, false, colors.muted);
  text("Invoice reference is the recorded purchase ID.", 40, noteY + 18, 9, false, colors.muted);
  panel(40, footerY, R - 40, 48, 7, colors.panel);
  text("Thank you for choosing MLM LIVE.", 54, footerY + 21, 12, true, colors.navy);
  text("Computer-generated payment acknowledgement.", 54, footerY + 37, 9, false, colors.muted);
  return pdf;
}
export async function downloadPaymentInvoice(invoice) {
  if (document.fonts?.ready) await document.fonts.ready;
  const pdf = createPaymentInvoice(invoice),
    fileName = `MLMLIVE_Invoice_${clean(invoice.invoiceId).replace(/[^A-Za-z0-9_-]/g, "")}.pdf`;
  if (window.ReactNativeWebView) {
    const base64 = pdf.output("datauristring");
    window.ReactNativeWebView.postMessage(
      JSON.stringify({
        type: /Android/i.test(navigator.userAgent)
          ? "DOWNLOAD_PDF"
          : "SHARE_SOMETHING",
        base64,
        fileName,
        mimeType: "application/pdf",
        text: "MLM LIVE payment invoice",
      }),
    );
  } else pdf.save(fileName);
  return { fileName, pages: pdf.getNumberOfPages() };
}
