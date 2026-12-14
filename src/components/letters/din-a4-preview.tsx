"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Printer } from "lucide-react";
import type { jsPDF } from "jspdf";
import { DIN5008 as L, type PrintableLetter } from "@/lib/letters/layout";
import { typesetLetter } from "@/lib/letters/typeset";
import { downloadLetterPdf } from "@/lib/pdf/din5008-pdf";
import { Modal } from "@/components/ui/modal";
import { Button, IconButton, Spinner } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/provider";

const mm = (value: number) => `${value}mm`;
const WIDTH_PX = L.pageWidthMm * 96 / 25.4;

/** The screen shows one scaled sheet; printing restores ALL sheets to 1:1 A4 size. */
export function DinA4Preview({ letter, showWindow = true, showFoldMarks = true, printable = true, className = "" }: {
  letter: PrintableLetter;
  showWindow?: boolean;
  showFoldMarks?: boolean;
  printable?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const wrapper = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [page, setPage] = useState(0);
  const [metrics, setMetrics] = useState<jsPDF | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const el = wrapper.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / WIDTH_PX);
    const observer = new ResizeObserver(update);
    observer.observe(el);
    update();
    import("jspdf").then(({ jsPDF: PDF }) => {
      if (active) setMetrics(new PDF({ unit: "mm", format: "a4" }));
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; observer.disconnect(); };
  }, []);

  const layout = useMemo(() => metrics ? typesetLetter(metrics, letter) : null, [metrics, letter]);
  const count = layout?.sheets.length ?? 1;
  const current = Math.min(page, count - 1);
  const signature = letter.sender.signatureDataUrl;

  return (
    <div ref={wrapper} className={`w-full min-w-0 ${className}`}>
      {!layout && <div aria-busy={!failed} className="grid aspect-[210/297] place-content-center rounded-2xl border border-line bg-white p-6 text-sm text-mute">
        {failed ? t("admin.printFailed") : <Spinner />}
      </div>}
      {layout && !layout.windowFits && <p className="no-print mb-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800" role="alert">{t("gen.addressTooLong")}</p>}
      {layout && count > 1 && (
        <div className="no-print mb-3 flex items-center justify-center gap-3 rounded-full border border-line bg-white p-1 text-xs font-semibold tabular-nums">
          <IconButton label={t("gen.prevPage")} disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft size={16} aria-hidden /></IconButton>
          <span aria-live="polite">{t("gen.pageOf", { page: current + 1, total: count })}</span>
          <IconButton label={t("gen.nextPage")} disabled={current + 1 === count} onClick={() => setPage(current + 1)}><ChevronRight size={16} aria-hidden /></IconButton>
        </div>
      )}
      {layout && <div id={printable ? "print-area" : undefined} data-window-fits={layout.windowFits}>
        {layout.sheets.map((sheet, index) => (
          <div key={index} className={`din-frame relative aspect-[210/297] w-full overflow-hidden rounded-[1.2rem] bg-white shadow-[0_24px_60px_-34px_#16151a55] ring-1 ring-line-strong ${index !== current ? "hidden" : ""}`}>
            <div className="din-sheet absolute top-0 left-0 origin-top-left bg-white text-black" style={{
              width: mm(L.pageWidthMm), height: mm(L.pageHeightMm), transform: `scale(${scale})`, fontFamily: "Helvetica, Arial, sans-serif", letterSpacing: 0,
            }}>
              {index === 0 && showFoldMarks && [L.foldMark1Mm, L.punchMarkMm, L.foldMark2Mm].map((top) => (
                <span key={top} className="absolute left-0" style={{ top: mm(top), width: mm(top === L.punchMarkMm ? 7 : 5), borderTop: "0.2mm solid #afafaf" }} aria-hidden />
              ))}
              {index === 0 && showWindow && (
                <div className="no-print pointer-events-none absolute border border-dashed border-accent/65 bg-brand-50/55" aria-hidden
                  style={{ top: mm(L.windowTopMm), left: mm(L.windowLeftMm), height: mm(L.windowHeightMm), width: mm(L.windowWidthMm) }}>
                  <span className="absolute right-1.5 bottom-1 rounded-full bg-white/90 px-1.5 py-0.5 text-[6pt] font-semibold text-accent-deep">C6/5 · 20 × 45 mm</span>
                </div>
              )}
              {sheet.lines.map(({ text, kind, x, y, size }, i) => (
                <div key={i} data-block={kind} className="absolute leading-none whitespace-pre" style={{
                  left: mm(x), top: mm(y), fontSize: `${size}pt`, fontWeight: kind === "subject" ? 700 : 400,
                  color: kind === "sender" ? "#5f5f5f" : kind === "info" ? "#4b4b4b" : "black",
                  ...(kind === "sender" ? { width: mm(L.addressWidthMm), height: "4.5mm", borderBottom: "0.15mm solid #c8c8c8" } : {}),
                }}>{text}</div>
              ))}
              {sheet.signatureY !== undefined && signature && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={signature} alt="" className="absolute" style={{ top: mm(sheet.signatureY), left: mm(L.marginLeftMm), width: mm(L.signatureWidthMm), height: mm(L.signatureHeightMm) }} />
              )}
            </div>
          </div>
        ))}
      </div>}
    </div>
  );
}

export function DinA4PreviewModal({ open, onClose, title, letter, fileName }: {
  open: boolean;
  onClose: () => void;
  title: string;
  letter: PrintableLetter | null;
  fileName: string;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const [showWindow, setShowWindow] = useState(true);
  const [downloading, setDownloading] = useState(false);

  async function onDownload() {
    if (!letter) return;
    setDownloading(true);
    try {
      await downloadLetterPdf(letter, fileName);
    } catch {
      toast.error(t("admin.printFailed"));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Modal open={open && letter !== null} onClose={onClose} title={title} description={t("admin.printHint")} size="lg"
      footer={<>
        <label className="mr-auto inline-flex items-center gap-2 text-xs font-medium text-ink-2">
          <input type="checkbox" checked={showWindow} onChange={(event) => setShowWindow(event.target.checked)} className="size-4" />{t("gen.toggleWindow")}
        </label>
        <Button variant="outline" onClick={() => window.print()} icon={<Printer className="size-4" aria-hidden />}>{t("common.print")}</Button>
        <Button loading={downloading} onClick={onDownload} icon={<Download className="size-4" aria-hidden />}>{t("admin.downloadPdf")}</Button>
      </>}>
      {letter && <DinA4Preview letter={letter} showWindow={showWindow} className="mx-auto max-w-xl" />}
    </Modal>
  );
}
