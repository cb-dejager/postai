import type { jsPDF } from "jspdf";
import { DIN5008 as L, senderLine } from "@/lib/letters/layout";
import { formatLetterDate } from "@/lib/format";
import type { FormFieldDto, OrderSnapshot, SenderInfo } from "@/lib/types";

/** A filled-in paper form, rendered as a clean A4 table or visual scan overlay. */
export interface PrintableFormField {
  id?: string;
  label: string;
  value: string;
  x?: number; // 0-100 percentage
  y?: number; // 0-100 percentage
  width?: number;
  fontSize?: number;
}

export interface PrintableForm {
  sender: SenderInfo;
  formTitle: string;
  reference?: string;
  fields: PrintableFormField[];
  /** Already formatted, e.g. "12.06.2026". */
  date: string;
  recipient: { name: string; line1: string; line2: string };
  backgroundImage?: string | null;
  overlayMode?: boolean;
}

interface PlacedText {
  x: number;
  y: number;
  size: number;
  bold: boolean;
  tone: "ink" | "muted" | "faint";
  text: string;
}

export interface FormSheet {
  lines: PlacedText[];
  separators: number[];
  signatureY?: number;
}

const LABEL_WIDTH = 58;
const VALUE_X = 82;
const VALUE_WIDTH = 108;

function headerLabels(country: SenderInfo["country"]): { field: string; detail: string } {
  return country === "NL" ? { field: "Veld", detail: "Gegevens" } : { field: "Feld", detail: "Angabe" };
}

/**
 * Standard DIN 5008 table layout:
 * The recipient block keeps the exact C6/5 window position (20 mm left, 45 mm top)
 * so the form can go straight into a window envelope after payment.
 */
export function typesetForm(metrics: jsPDF, form: PrintableForm) {
  let page: FormSheet = { lines: [], separators: [] };
  const sheets = [page];
  const place = (line: PlacedText) => {
    page.lines.push(line);
  };
  function wrap(text: string, width: number, size: number, bold = false) {
    metrics.setFont("helvetica", bold ? "bold" : "normal");
    metrics.setFontSize(size);
    return metrics.splitTextToSize(text, width) as string[];
  }

  const sender = senderLine(form.sender);
  if (sender) {
    metrics.setFont("helvetica", "normal");
    metrics.setFontSize(7);
    const size = Math.min(7, (7 * L.addressWidthMm) / metrics.getTextWidth(sender));
    place({ x: L.senderLeftMm, y: L.senderTopMm, size, bold: false, tone: "muted", text: sender });
  }

  const addressParts = [form.recipient.name, form.recipient.line1, form.recipient.line2].filter(
    (part) => part && part.trim().length > 0,
  );
  let addressY: number = L.addressTopMm;
  for (const part of addressParts) {
    for (const text of wrap(part, L.addressWidthMm, L.fontSizePt)) {
      place({ x: L.addressLeftMm, y: addressY, size: L.fontSizePt, bold: false, tone: "ink", text });
      addressY += L.lineHeightMm;
    }
  }
  const windowFits = addressY <= L.windowTopMm + L.windowHeightMm;

  place({ x: L.infoLeftMm, y: L.infoTopMm, size: 8.8, bold: false, tone: "muted", text: `Datum: ${form.date}` });

  let cursor = Math.max(L.subjectTopMm, addressY + 5);
  function ensureSpace(height: number) {
    if (cursor + height <= L.pageBottomMm) return;
    page = { lines: [], separators: [] };
    sheets.push(page);
    cursor = L.continuationTopMm;
  }

  for (const text of wrap(form.formTitle || "Formular", L.contentWidthMm, 14, true)) {
    ensureSpace(7);
    place({ x: L.marginLeftMm, y: cursor, size: 14, bold: true, tone: "ink", text });
    cursor += 7;
  }
  if (form.reference?.trim()) {
    ensureSpace(L.lineHeightMm);
    place({ x: L.marginLeftMm, y: cursor, size: 10, bold: false, tone: "muted", text: form.reference.trim() });
    cursor += L.lineHeightMm;
  }
  cursor += 4;

  const labels = headerLabels(form.sender.country);
  ensureSpace(8);
  page.separators.push(cursor - 2);
  place({ x: L.marginLeftMm, y: cursor, size: 10, bold: true, tone: "muted", text: labels.field });
  place({ x: VALUE_X, y: cursor, size: 10, bold: true, tone: "muted", text: labels.detail });
  cursor += 8;

  for (const field of form.fields) {
    const labelLines = wrap(field.label || "—", LABEL_WIDTH, 10);
    const valueLines = wrap(field.value.trim() ? field.value : "—", VALUE_WIDTH, 10);
    const rowHeight = Math.max(labelLines.length, valueLines.length) * L.lineHeightMm;
    ensureSpace(rowHeight + 3);
    page.separators.push(cursor - 1.5);
    for (const [index, text] of labelLines.entries()) {
      place({ x: L.marginLeftMm, y: cursor + index * L.lineHeightMm, size: 10, bold: false, tone: "muted", text });
    }
    for (const [index, text] of valueLines.entries()) {
      place({ x: VALUE_X, y: cursor + index * L.lineHeightMm, size: 10, bold: false, tone: "ink", text });
    }
    cursor += rowHeight + 3;
  }
  page.separators.push(cursor - 1.5);

  if (form.sender.signatureDataUrl?.startsWith("data:image/png;base64,")) {
    ensureSpace(L.signatureHeightMm + 8);
    cursor += 5;
    page.signatureY = cursor;
  }

  return { sheets, windowFits };
}

async function resolveImageDataUri(src: string): Promise<string> {
  if (src.startsWith("data:")) return src;
  if (typeof window !== "undefined") {
    const res = await fetch(src);
    const blob = await res.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  }
  // Server-side
  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const filePath = path.join(process.cwd(), "public", src.replace(/^\//, ""));
    const buffer = await fs.readFile(filePath);
    const mime = src.endsWith(".jpg") || src.endsWith(".jpeg") ? "image/jpeg" : "image/png";
    return `data:${mime};base64,${buffer.toString("base64")}`;
  } catch (err) {
    return src;
  }
}

/** Start each form on a fresh sheet, never inside another customer's document. Print simplex. */
export async function createFormPrintRun(forms: readonly PrintableForm[], foldMarks = true): Promise<jsPDF> {
  if (!forms.length) throw new Error("No forms selected");
  const { jsPDF: JsPDF } = await import("jspdf");
  const doc = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });

  for (const [index, form] of forms.entries()) {
    if (index > 0) doc.addPage();

    // Check if visual scan overlay mode should be used (Stirling-PDF style: 100% original form layout preserved!)
    const hasOverlayCoords = form.fields.some((f) => f.x !== undefined && f.y !== undefined);
    const useVisualOverlay = form.overlayMode !== false && Boolean(form.backgroundImage) && hasOverlayCoords;

    if (useVisualOverlay && form.backgroundImage) {
      try {
        const dataUri = await resolveImageDataUri(form.backgroundImage);
        // Render original form page across full A4 sheet
        doc.addImage(dataUri, "JPEG", 0, 0, 210, 297);

        // Print filled-in values into the exact form boxes with clean dark ink
        doc.setFont("helvetica", "bold");
        doc.setTextColor(15, 23, 42); // deep readable ink

        for (const field of form.fields) {
          if (field.x !== undefined && field.y !== undefined && field.value && field.value.trim()) {
            const xMm = (field.x / 100) * 210;
            const yMm = (field.y / 100) * 297;
            doc.setFontSize(field.fontSize ?? 10.5);
            doc.text(field.value.trim(), xMm, yMm, { baseline: "top" });
          }
        }

        // Fill signature and date on original signature line if available
        if (form.sender.signatureDataUrl?.startsWith("data:image/png;base64,")) {
          doc.addImage(form.sender.signatureDataUrl, "PNG", 95, 274, 48, 14);
        }
        const placeDate = `${form.sender.city || "Aachen"}, ${form.date}`;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.text(placeDate, 32, 281, { baseline: "top" });

        continue;
      } catch (err) {
        // Fall back to DIN A4 table layout if image loading fails
      }
    }

    // Standard DIN 5008 clean table layout
    const { sheets } = typesetForm(doc, form);
    const tones = { ink: 0, muted: 75, faint: 150 } as const;

    for (const [page, sheet] of sheets.entries()) {
      if (page > 0) doc.addPage();
      if (!page && foldMarks) {
        doc.setDrawColor(175);
        doc.setLineWidth(0.2);
        doc.line(0, L.foldMark1Mm, 5, L.foldMark1Mm);
        doc.line(0, L.punchMarkMm, 7, L.punchMarkMm);
        doc.line(0, L.foldMark2Mm, 5, L.foldMark2Mm);
      }
      doc.setDrawColor(215);
      doc.setLineWidth(0.15);
      for (const y of sheet.separators) {
        doc.line(L.marginLeftMm, y, L.marginLeftMm + L.contentWidthMm, y);
      }
      for (const { x, y, size, bold, tone, text } of sheet.lines) {
        doc.setTextColor(tones[tone]);
        doc.setFont("helvetica", bold ? "bold" : "normal");
        doc.setFontSize(size);
        doc.text(text, x, y, { baseline: "top" });
      }
      if (sheet.signatureY !== undefined && form.sender.signatureDataUrl) {
        doc.addImage(
          form.sender.signatureDataUrl,
          "PNG",
          L.marginLeftMm,
          sheet.signatureY,
          L.signatureWidthMm,
          L.signatureHeightMm,
        );
      }
    }
  }

  return doc;
}

export async function downloadFormPdf(form: PrintableForm, fileName: string): Promise<void> {
  const doc = await createFormPrintRun([form]);
  doc.save(fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`);
}

export async function formPdfBase64(form: PrintableForm): Promise<{ base64: string; filename: string }> {
  const doc = await createFormPrintRun([form]);
  const uri = doc.output("datauristring") as string;
  return { base64: uri.split(",")[1] ?? "", filename: "formulier.pdf" };
}

/** Readable plain-text twin of the table, stored on the letter so lists stay useful. */
export function renderFormBody(formTitle: string, fields: Array<{ label: string; value: string }>): string {
  const rows = fields
    .filter((field) => field.label.trim().length > 0)
    .map((field) => `${field.label.trim()}: ${field.value.trim() ? field.value.trim() : "—"}`);
  return [`Formulier: ${formTitle.trim() || "—"}`, "", ...rows].join("\n");
}

export function orderSnapshotToPrintableForm(snapshot: OrderSnapshot): PrintableForm {
  return {
    sender: snapshot.sender,
    formTitle: snapshot.title,
    reference: snapshot.reference,
    fields: (snapshot.formFields ?? []).map((field) => ({
      label: field.label,
      value: field.value,
      x: (field as FormFieldDto).x,
      y: (field as FormFieldDto).y,
      width: (field as FormFieldDto).width,
      fontSize: (field as FormFieldDto).fontSize,
    })),
    date: formatLetterDate(new Date(snapshot.letterDate)),
    recipient: { name: snapshot.recipient.name, line1: snapshot.recipient.line1, line2: snapshot.recipient.line2 },
    backgroundImage: snapshot.formImageBase64 ?? null,
    overlayMode: Boolean(snapshot.formImageBase64 && (snapshot.formFields?.some((f) => (f as FormFieldDto).x !== undefined))),
  };
}
