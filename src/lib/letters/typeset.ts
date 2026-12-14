import type { jsPDF } from "jspdf";
import { DIN5008 as L, infoBlockLines, recipientLines, senderLine, type PrintableLetter } from "@/lib/letters/layout";

type LineKind = "sender" | "address" | "info" | "subject" | "body";
export interface PrintLine {
  kind: LineKind;
  x: number;
  y: number;
  size: number;
  text: string;
}
export interface PrintSheet {
  lines: PrintLine[];
  signatureY?: number;
}

/**
 * Layout only: jsPDF provides the same Helvetica metrics for both the HTML A4 sheets and
 * the final PDF. All coordinates are top-left, in millimetres. No customer data is cached.
 */
export function typesetLetter(metrics: jsPDF, letter: PrintableLetter) {
  let page: PrintSheet = { lines: [] };
  const sheets = [page];
  const place = (kind: LineKind, text: string, x: number, y: number, size: number) => {
    page.lines.push({ kind, text, x, y, size });
  };
  function wrap(text: string, width: number, size: number, bold = false) {
    metrics.setFont("helvetica", bold ? "bold" : "normal");
    metrics.setFontSize(size);
    return metrics.splitTextToSize(text, width) as string[];
  }

  const sender = senderLine(letter.sender);
  if (sender) {
    metrics.setFont("helvetica", "normal");
    metrics.setFontSize(7);
    const size = Math.min(7, 7 * L.addressWidthMm / metrics.getTextWidth(sender));
    place("sender", sender, L.senderLeftMm, L.senderTopMm, size);
  }
  let addressY: number = L.addressTopMm;
  for (const part of recipientLines(letter.content)) {
    for (const line of wrap(part, L.addressWidthMm, L.fontSizePt)) {
      place("address", line, L.addressLeftMm, addressY, L.fontSizePt);
      addressY += L.lineHeightMm;
    }
  }
  const windowFits = addressY <= L.windowTopMm + L.windowHeightMm;

  let infoY: number = L.infoTopMm;
  for (const part of infoBlockLines(letter)) {
    for (const line of wrap(part, L.infoWidthMm, 8.8)) {
      place("info", line, L.infoLeftMm, infoY, 8.8);
      infoY += 4.6;
    }
  }

  let cursor = Math.max(L.subjectTopMm, infoY + 5, addressY + 5);
  function ensureSpace(height: number) {
    if (cursor + height <= L.pageBottomMm) return;
    page = { lines: [] };
    sheets.push(page);
    cursor = L.continuationTopMm;
  }
  for (const line of wrap(letter.content.subject || " ", L.contentWidthMm, L.fontSizePt, true)) {
    ensureSpace(L.lineHeightMm);
    place("subject", line, L.marginLeftMm, cursor, L.fontSizePt);
    cursor += L.lineHeightMm;
  }
  cursor = Math.max(L.bodyTopMm, cursor + 5);
  for (const paragraph of letter.content.body.replace(/\r\n?/g, "\n").split("\n")) {
    if (!paragraph.trim()) {
      cursor += L.lineHeightMm;
      continue;
    }
    for (const line of wrap(paragraph, L.contentWidthMm, L.fontSizePt)) {
      ensureSpace(L.lineHeightMm);
      place("body", line, L.marginLeftMm, cursor, L.fontSizePt);
      cursor += L.lineHeightMm;
    }
  }
  if (letter.sender.signatureDataUrl?.startsWith("data:image/png;base64,")) {
    ensureSpace(L.signatureHeightMm + 3);
    page.signatureY = cursor + 3;
  }
  return { sheets, windowFits };
}
