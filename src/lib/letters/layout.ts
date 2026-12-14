import type { LetterContent, OrderSnapshot, SenderInfo } from "@/lib/types";
import { formatLetterDate } from "@/lib/format";

/**
 * DIN 5008 Form B layout, in millimetres. This is the single source of truth for
 * the on-screen A4 preview, the print stylesheet and the jsPDF export.
 *
 * Window envelopes (C6/5, DL with window):
 *   the address field starts 45 mm from the top and 20 mm from the left edge.
 */
export const DIN5008 = {
  pageWidthMm: 210,
  pageHeightMm: 297,
  senderTopMm: 38,
  senderLeftMm: 20,
  windowTopMm: 45,
  windowLeftMm: 20,
  windowWidthMm: 85,
  windowHeightMm: 40,
  addressTopMm: 45,
  addressLeftMm: 20,
  addressWidthMm: 85,
  infoLeftMm: 125,
  infoTopMm: 45,
  infoWidthMm: 65,
  foldMark1Mm: 105,
  punchMarkMm: 148.5,
  foldMark2Mm: 210,
  subjectTopMm: 100,
  bodyTopMm: 112,
  marginLeftMm: 20,
  contentWidthMm: 170,
  continuationTopMm: 25,
  pageBottomMm: 280,
  lineHeightMm: 5,
  fontSizePt: 11,
  signatureWidthMm: 46,
  signatureHeightMm: 16,
} as const;

/** Above this length the body will almost certainly not fit on one A4 page. */
export const BODY_SOFT_LIMIT_CHARS = 2500;

/** Everything needed to render or print one letter. */
export interface PrintableLetter {
  sender: SenderInfo;
  content: LetterContent;
  /** Already formatted, e.g. "12.06.2026". */
  date: string;
}

export function orderSnapshotToPrintableLetter(snapshot: OrderSnapshot): PrintableLetter {
  return {
    sender: snapshot.sender,
    content: {
      recipientName: snapshot.recipient.name,
      recipientLine1: snapshot.recipient.line1,
      recipientLine2: snapshot.recipient.line2,
      reference: snapshot.reference,
      subject: snapshot.subject,
      body: snapshot.body,
      summary: "",
    },
    date: formatLetterDate(new Date(snapshot.letterDate)),
  };
}

export function senderLine(sender: SenderInfo): string {
  return [sender.name, sender.street, [sender.postalCode, sender.city].filter(Boolean).join(" ")]
    .filter((part) => part && part.trim().length > 0)
    .join(" · ");
}

export function recipientLines(content: LetterContent): string[] {
  return [content.recipientName, content.recipientLine1, content.recipientLine2].filter(
    (line) => line && line.trim().length > 0,
  );
}

/** Detects whether the letter itself reads as Dutch or German for the info-block labels. */
export function detectLetterLanguage(letter: PrintableLetter): "nl" | "de" {
  const sample = `${letter.content.subject} ${letter.content.body} ${letter.content.recipientLine2}`.toLowerCase();
  if (/(geachte|met vriendelijke groet|belastingdienst|postbus|bezwaar|uitstel)/.test(sample)) return "nl";
  if (/(sehr geehrte|mit freundlichen grüßen|finanzamt|einspruch|kündigung|postfach)/.test(sample)) return "de";
  return letter.sender.country === "NL" ? "nl" : "de";
}

/** Lines for the right-hand information block (Informationsblock). */
export function infoBlockLines(letter: PrintableLetter): string[] {
  const isDutch = detectLetterLanguage(letter) === "nl";
  const lines = [`Datum: ${letter.date}`];
  if (letter.content.reference.trim()) {
    lines.push(`${isDutch ? "Kenmerk" : "Referenz"}: ${letter.content.reference.trim()}`);
  }
  if (letter.sender.email) lines.push(`${isDutch ? "E-mail" : "E-Mail"}: ${letter.sender.email}`);
  if (letter.sender.phone) lines.push(`Tel.: ${letter.sender.phone}`);
  return lines;
}
