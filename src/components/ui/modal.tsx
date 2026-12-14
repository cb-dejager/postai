"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/i18n/provider";

export function Modal({
  open, onClose, title, description, children, footer, size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const titleId = useId();
  const descriptionId = useId();
  const { t } = useI18n();
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);

  useEffect(() => {
    const panel = dialog.current;
    if (!open || !panel) return;
    const trigger = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close.current();
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(
        'a[href], button:enabled, input:enabled, select:enabled, textarea:enabled, [tabindex]:not([tabindex="-1"])',
      )).filter((el) => el.getClientRects().length);
      const first = focusable[0];
      const last = focusable.at(-1);
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        last?.focus();
        event.preventDefault();
      } else if (!event.shiftKey && active === last) {
        first?.focus();
        event.preventDefault();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  const sizeClass = size === "sm" ? "max-w-md" : size === "lg" ? "max-w-3xl" : "max-w-xl";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="animate-fade-in absolute inset-0 bg-ink/45 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} tabIndex={-1}
        className={`animate-modal-in relative flex max-h-[94dvh] w-full flex-col ${sizeClass} overflow-y-auto rounded-t-[1.6rem] border border-line bg-white p-5 shadow-[0_26px_70px_-24px_#16151a57,0_2px_6px_#16151a0d] outline-none! sm:rounded-[1.5rem] sm:p-7`}>
        <div className="flex shrink-0 items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={titleId} className="line-clamp-2 text-lg font-bold tracking-[-.02em] text-ink">{title}</h2>
            {description && <p id={descriptionId} className="mt-1 text-sm leading-relaxed text-mute">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="-mr-1.5 -mt-1 grid size-9 shrink-0 place-items-center rounded-full border border-line text-mute transition hover:border-ink hover:bg-paper hover:text-ink">
            <X size={16} aria-hidden />
          </button>
        </div>
        {children && <div className="-mx-2 mt-4 min-h-0 overflow-y-auto overscroll-contain px-2 py-1 [@media(max-height:490px)]:shrink-0">{children}</div>}
        {footer && <div className="mt-4 flex shrink-0 flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">{footer}</div>}
      </div>
    </div>
  );
}
