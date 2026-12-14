import type { jsPDF } from "jspdf";
import { DIN5008 as L, type PrintableLetter } from "@/lib/letters/layout";
import { typesetLetter } from "@/lib/letters/typeset";

/** Start each envelope on a fresh sheet, never inside another customer's letter. Print simplex. */
export async function createPrintRun(letters: readonly PrintableLetter[], foldMarks = true): Promise<jsPDF> {
  if (!letters.length) throw new Error("No letters selected");
  const { jsPDF: JsPDF } = await import("jspdf");
  const doc = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  doc.setProperties({
    title: letters.length === 1 ? letters[0].content.subject || "Brief" : "PostAI",
    author: letters.length === 1 ? letters[0].sender.name : "PostAI",
    creator: "PostAI",
  });
  for (const [index, letter] of letters.entries()) {
    const { sheets, windowFits } = typesetLetter(doc, letter);
    if (!windowFits) throw new Error("Address exceeds envelope window");
    for (const [page, sheet] of sheets.entries()) {
      if (index || page) doc.addPage();
      if (!page && foldMarks) {
        doc.setDrawColor(175);
        doc.setLineWidth(0.2);
        doc.line(0, L.foldMark1Mm, 5, L.foldMark1Mm);
        doc.line(0, L.punchMarkMm, 7, L.punchMarkMm);
        doc.line(0, L.foldMark2Mm, 5, L.foldMark2Mm);
      }
      for (const { kind, text, x, y, size } of sheet.lines) {
        if (kind === "sender") {
          doc.setDrawColor(200);
          doc.setLineWidth(0.15);
          doc.line(x, y + 4.5, x + L.addressWidthMm, y + 4.5);
        }
        doc.setTextColor(kind === "sender" ? 95 : kind === "info" ? 75 : 0);
        doc.setFont("helvetica", kind === "subject" ? "bold" : "normal");
        doc.setFontSize(size);
        doc.text(text, x, y, { baseline: "top" });
      }
      if (sheet.signatureY !== undefined && letter.sender.signatureDataUrl) {
        doc.addImage(letter.sender.signatureDataUrl, "PNG", L.marginLeftMm, sheet.signatureY, L.signatureWidthMm, L.signatureHeightMm);
      }
    }
  }
  return doc;
}

export function createLetterPdf(letter: PrintableLetter, foldMarks = true) {
  return createPrintRun([letter], foldMarks);
}

export async function downloadLetterPdf(letter: PrintableLetter, fileName: string, foldMarks = true): Promise<void> {
  const doc = await createLetterPdf(letter, foldMarks);
  doc.save(fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`);
}
