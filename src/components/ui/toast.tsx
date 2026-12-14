"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";

type ToastTone = "success" | "error" | "info";
interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}
interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const toneStyles: Record<ToastTone, { icon: typeof Info; badgeClass: string }> = {
  success: { icon: CheckCircle2, badgeClass: "bg-mint text-mint-deep" },
  error: { icon: AlertTriangle, badgeClass: "bg-[#fff1f2] text-[#be123c]" },
  info: { icon: Info, badgeClass: "bg-[#f5f3ff] text-accent" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      counter.current += 1;
      const id = counter.current;
      setItems((current) => [...current.slice(-3), { id, tone, message }]);
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push("success", message),
      error: (message) => push("error", message),
      info: (message) => push("info", message),
    }),
    [push],
  );

  return (
    <ToastContext value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[45] flex flex-col items-end gap-2 sm:inset-x-auto sm:left-auto sm:right-6 sm:bottom-6"
      >
        {items.map((item) => {
          const { icon: Icon, badgeClass } = toneStyles[item.tone];
          return (
            <div
              key={item.id}
              role="status"
              className="animate-toast-in flex w-full max-w-sm items-center gap-3 rounded-2xl border border-line bg-white/95 px-4 py-3.5 shadow-[0_22px_50px_-24px_#16151a57] backdrop-blur-md"
            >
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${badgeClass}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="flex-1 text-sm font-medium text-ink">{item.message}</p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label={t("common.close")}
                className="pointer-events-auto -m-1 grid h-7 w-7 place-items-center rounded-full text-mute transition hover:bg-canvas hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside <ToastProvider>");
  return context;
}
