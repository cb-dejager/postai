"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Layers,
  Printer,
} from "lucide-react";
import type { jsPDF } from "jspdf";
import { DIN5008 as L } from "@/lib/letters/layout";
import {
  downloadFormPdf,
  typesetForm,
  type PrintableForm,
} from "@/lib/pdf/form-pdf";
import { Modal } from "@/components/ui/modal";
import { Button, IconButton, Spinner } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/provider";

const mm = (value: number) => `${value}mm`;
const WIDTH_PX = (L.pageWidthMm * 96) / 25.4;

const toneClass: Record<string, string> = {
  ink: "text-black",
  muted: "text-[#4b4b4b]",
  faint: "text-[#969696]",
};

/**
 * Live A4 preview of a filled-in form.
 * Supports both:
 * 1. Visual Form Overlay (Stirling-PDF style: 100% original form layout preserved, with crisp typed values in the boxes)
 * 2. Standard DIN 5008 Clean Table layout
 */
export function FormA4Preview({
  form,
  showFoldMarks = true,
  printable = true,
  className = "",
}: {
  form: PrintableForm;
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

  const hasOverlayFields = form.fields.some(
    (f) => f.x !== undefined && f.y !== undefined,
  );
  const canUseOverlay = Boolean(form.backgroundImage) && hasOverlayFields;
  const [overlayPreference, setOverlayPreference] = useState<boolean | null>(
    null,
  );
  const useOverlay = overlayPreference ?? canUseOverlay;

  useEffect(() => {
    let active = true;
    const el = wrapper.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / WIDTH_PX);
    const observer = new ResizeObserver(update);
    observer.observe(el);
    update();
    import("jspdf")
      .then(({ jsPDF: PDF }) => {
        if (active) setMetrics(new PDF({ unit: "mm", format: "a4" }));
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      observer.disconnect();
    };
  }, []);

  const layout = useMemo(
    () => (metrics ? typesetForm(metrics, form) : null),
    [metrics, form],
  );
  const count = layout?.sheets.length ?? 1;
  const current = Math.min(page, count - 1);
  const signature = form.sender.signatureDataUrl;

  return (
    <div ref={wrapper} className={`w-full min-w-0 ${className}`}>
      {/* Mode switcher if original scan overlay is available */}
      {canUseOverlay ? (
        <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-full border border-line bg-paper p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setOverlayPreference(true)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition ${
                useOverlay
                  ? "bg-white text-accent shadow-xs ring-1 ring-line-strong font-bold"
                  : "text-mute hover:text-ink"
              }`}
            >
              <Layers className="size-3.5" aria-hidden />
              {t("form.viewOriginalOverlay")}
            </button>
            <button
              type="button"
              onClick={() => setOverlayPreference(false)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition ${
                !useOverlay
                  ? "bg-white text-ink shadow-xs ring-1 ring-line-strong font-bold"
                  : "text-mute hover:text-ink"
              }`}
            >
              <FileText className="size-3.5" aria-hidden />
              {t("form.viewTableLayout")}
            </button>
          </div>
          <span className="text-[11px] font-medium text-mute hidden sm:inline">
            {useOverlay
              ? t("form.originalLayoutPreserved")
              : t("form.cleanTableMode")}
          </span>
        </div>
      ) : null}

      {!layout && !useOverlay && (
        <div
          aria-busy={!failed}
          className="grid aspect-[210/297] place-content-center rounded-2xl border border-line bg-white p-6 text-sm text-mute"
        >
          {failed ? t("admin.printFailed") : <Spinner />}
        </div>
      )}

      {/* VISUAL ORIGINAL SCAN OVERLAY MODE (Stirling-PDF style) */}
      {useOverlay && form.backgroundImage ? (
        <div
          id={printable ? "print-area" : undefined}
          className="relative aspect-[210/297] w-full overflow-hidden rounded-[1.2rem] bg-white shadow-[0_24px_60px_-34px_#16151a55] ring-1 ring-line-strong"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={form.backgroundImage}
            alt="Origineel formulier"
            className="absolute inset-0 h-full w-full object-fill select-none pointer-events-none"
          />

          {/* Precision typed text fields placed in exact form boxes */}
          {form.fields.map((field) =>
            field.x !== undefined && field.y !== undefined && field.value ? (
              <div
                key={field.id}
                style={{
                  position: "absolute",
                  left: `${field.x}%`,
                  top: `${field.y}%`,
                  width: field.width ? `${field.width}%` : "auto",
                  fontSize: `clamp(8px, ${(field.fontSize ?? 10.5) * scale * 1.3}px, 16px)`,
                  fontWeight: 700,
                  color: "#0f172a",
                  lineHeight: 1.15,
                  fontFamily: "Helvetica, Arial, sans-serif",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  pointerEvents: "none",
                  textShadow: "0 0 1px rgba(255,255,255,0.7)",
                }}
                title={`${field.label}: ${field.value}`}
              >
                {field.value}
              </div>
            ) : null,
          )}

          {/* Signature overlaid on signature line */}
          {signature ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={signature}
              alt="Handtekening"
              style={{
                position: "absolute",
                left: "45.5%",
                top: "92.2%",
                width: "23%",
                height: "5.5%",
                objectFit: "contain",
                objectPosition: "left bottom",
                pointerEvents: "none",
              }}
            />
          ) : null}

          {/* City and date overlaid on "Ort, Datum" line */}
          <div
            style={{
              position: "absolute",
              left: "15.2%",
              top: "95.0%",
              fontSize: `clamp(7px, ${9.5 * scale * 1.3}px, 14px)`,
              fontWeight: 500,
              color: "#0f172a",
              fontFamily: "Helvetica, Arial, sans-serif",
              pointerEvents: "none",
              whiteSpace: "nowrap",
            }}
          >
            {form.sender.city || "Aachen"}, {form.date}
          </div>
        </div>
      ) : (
        /* STANDARD DIN 5008 CLEAN TABLE LAYOUT */
        <>
          {layout && !layout.windowFits && (
            <p
              className="no-print mb-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"
              role="alert"
            >
              {t("gen.addressTooLong")}
            </p>
          )}
          {layout && count > 1 && (
            <div className="no-print mb-3 flex items-center justify-center gap-3 rounded-full border border-line bg-white p-1 text-xs font-semibold tabular-nums">
              <IconButton
                label={t("gen.prevPage")}
                disabled={!current}
                onClick={() => setPage(current - 1)}
              >
                <ChevronLeft size={16} aria-hidden />
              </IconButton>
              <span aria-live="polite">
                {t("gen.pageOf", { page: current + 1, total: count })}
              </span>
              <IconButton
                label={t("gen.nextPage")}
                disabled={current + 1 === count}
                onClick={() => setPage(current + 1)}
              >
                <ChevronRight size={16} aria-hidden />
              </IconButton>
            </div>
          )}
          {layout && (
            <div
              id={printable ? "print-area" : undefined}
              data-window-fits={layout.windowFits}
            >
              {layout.sheets.map((sheet, index) => (
                <div
                  key={index}
                  className={`relative aspect-[210/297] w-full overflow-hidden rounded-[1.2rem] bg-white shadow-[0_24px_60px_-34px_#16151a55] ring-1 ring-line-strong ${index !== current ? "hidden" : ""}`}
                >
                  <div
                    className="absolute top-0 left-0 origin-top-left bg-white text-black"
                    style={{
                      width: mm(L.pageWidthMm),
                      height: mm(L.pageHeightMm),
                      transform: `scale(${scale})`,
                      fontFamily: "Helvetica, Arial, sans-serif",
                      letterSpacing: 0,
                    }}
                  >
                    {index === 0 &&
                      showFoldMarks &&
                      [L.foldMark1Mm, L.punchMarkMm, L.foldMark2Mm].map(
                        (top) => (
                          <span
                            key={top}
                            className="absolute left-0"
                            style={{
                              top: mm(top),
                              width: mm(top === L.punchMarkMm ? 7 : 5),
                              borderTop: "0.2mm solid #afafaf",
                            }}
                            aria-hidden
                          />
                        ),
                      )}
                    {sheet.separators.map((top, i) => (
                      <span
                        key={i}
                        className="absolute"
                        style={{
                          top: mm(top),
                          left: mm(L.marginLeftMm),
                          width: mm(L.contentWidthMm),
                          borderTop: "0.15mm solid #d7d7d7",
                        }}
                        aria-hidden
                      />
                    ))}
                    {sheet.lines.map(({ text, x, y, size, bold, tone }, i) => (
                      <div
                        key={i}
                        className={`absolute leading-none whitespace-pre ${bold ? "font-bold" : ""} ${toneClass[tone]}`}
                        style={{
                          left: mm(x),
                          top: mm(y),
                          fontSize: `${size}pt`,
                        }}
                      >
                        {text}
                      </div>
                    ))}
                    {sheet.signatureY !== undefined && signature && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={signature}
                        alt=""
                        className="absolute"
                        style={{
                          top: mm(sheet.signatureY),
                          left: mm(L.marginLeftMm),
                          width: mm(L.signatureWidthMm),
                          height: mm(L.signatureHeightMm),
                        }}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function FormPreviewModal({
  open,
  onClose,
  title,
  form,
  fileName,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  form: PrintableForm | null;
  fileName: string;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);

  async function onDownload() {
    if (!form) return;
    setDownloading(true);
    try {
      await downloadFormPdf(form, fileName);
    } catch {
      toast.error(t("admin.printFailed"));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Modal
      open={open && form !== null}
      onClose={onClose}
      title={title}
      description={t("admin.printHint")}
      size="lg"
      footer={
        <>
          <Button
            variant="outline"
            onClick={() => window.print()}
            icon={<Printer className="size-4" aria-hidden />}
          >
            {t("common.print")}
          </Button>
          <Button
            loading={downloading}
            onClick={onDownload}
            icon={<Download className="size-4" aria-hidden />}
          >
            {t("admin.downloadPdf")}
          </Button>
        </>
      }
    >
      {form && <FormA4Preview form={form} className="mx-auto max-w-xl" />}
    </Modal>
  );
}
