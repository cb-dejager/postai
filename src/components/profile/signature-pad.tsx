"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Eraser, PenTool } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Button } from "@/components/ui";

const LOGICAL_WIDTH = 460;
const LOGICAL_HEIGHT = 150;

/**
 * Lightweight pointer-based handwritten signature pad (mouse, trackpad, touch, stylus).
 * Exports a compact transparent PNG data URL ready for DIN 5008 preview and jsPDF.
 */
export function SignaturePad({
  value,
  onChange,
  disabled = false,
}: {
  value: string | null | undefined;
  onChange: (next: string | null) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const hasStrokeRef = useRef(Boolean(value));
  const [hasInk, setHasInk] = useState(Boolean(value));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#0f172a";

    if (value && value.startsWith("data:image/png;base64,")) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        ctx.drawImage(img, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        hasStrokeRef.current = true;
        setHasInk(true);
      };
      img.src = value;
    } else {
      hasStrokeRef.current = false;
    }
  }, [value]);

  function coords(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
    };
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(event.pointerId);
    const { x, y } = coords(event);
    drawingRef.current = true;
    hasStrokeRef.current = true;
    setHasInk(true);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.2, y + 0.2);
    ctx.stroke();
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || disabled) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = coords(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    if (hasStrokeRef.current) {
      onChange(canvas.toDataURL("image/png"));
    }
  }

  function clear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }
    hasStrokeRef.current = false;
    setHasInk(false);
    onChange(null);
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-[1.1rem] border border-dashed border-line-strong bg-paper transition focus-within:border-accent">
        <canvas
          ref={canvasRef}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={finish}
          aria-label={t("prof.sectionSignature")}
          className="block h-36 w-full touch-none cursor-crosshair sm:h-40"
        />
        <div
          className="pointer-events-none absolute inset-x-6 bottom-6 border-b border-slate-300/80"
          aria-hidden="true"
        />
        {!hasInk ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-sm text-slate-400">
            <PenTool className="h-4 w-4" aria-hidden="true" />
            {t("prof.signaturePlaceholder")}
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>{hasInk ? t("prof.signatureSaved") : t("prof.signatureEmpty")}</span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={!hasInk || disabled}
          onClick={clear}
          icon={<Eraser className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          {t("prof.signatureClear")}
        </Button>
      </div>
    </div>
  );
}
