"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Package, Send } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import type { NotificationDto } from "@/lib/types";

/** In-app notification feed for "paid" and "sent" events. Copy is rendered in the active language. */
export function NotificationBell({ className = "" }: { className?: string }) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<NotificationDto[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [panelPos, setPanelPos] = useState<{ top: number; right: number; width: number } | null>(null);

  /** Anchor the panel under the bell and clamp it inside the viewport, so narrow
   * phone screens never clip the panel at the left edge. */
  const measurePanel = useCallback(() => {
    const anchor = buttonRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const viewport = window.innerWidth;
    const width = Math.min(336, viewport - 32);
    const right = Math.min(Math.max(16, viewport - rect.right), Math.max(16, viewport - width - 16));
    setPanelPos({ top: rect.bottom + 8, right, width });
  }, []);

  useEffect(() => {
    if (!open) return;
    measurePanel();
    window.addEventListener("resize", measurePanel);
    return () => window.removeEventListener("resize", measurePanel);
  }, [open, measurePanel]);

  const load = useCallback(async () => {
    try {
      const data = await api<{ items: NotificationDto[]; unread: number }>("/api/notifications");
      setItems(data.items);
      setUnread(data.unread);
    } catch {
      // Non-critical: keep whatever is on screen.
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => void load(), 0);
    const interval = window.setInterval(() => void load(), 60_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function markAll() {
    if (unread === 0 || busy) return;
    const previous = items;
    const previousUnread = unread;
    setBusy(true);
    setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
    setUnread(0);
    try {
      const data = await api<{ items: NotificationDto[]; unread: number }>("/api/notifications", {
        method: "POST",
        json: { action: "mark_all" },
      });
      setItems(data.items);
      setUnread(data.unread);
    } catch {
      setItems(previous);
      setUnread(previousUnread);
    } finally {
      setBusy(false);
    }
  }

  function copy(item: NotificationDto): { title: string; text: string } {
    const title = t(item.kind === "order_paid" ? "notif.orderPaid" : "notif.orderSent", {
      title: item.payload.title ?? "",
    });
    if (item.kind === "order_sent") {
      const code = item.payload.trackingCode;
      return {
        title,
        text: code ? t("notif.orderSentText", { code }) : t("notif.orderSentNoCode"),
      };
    }
    return { title, text: t("notif.orderPaidText") };
  }

  return (
    <div ref={container} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          setOpen((value) => !value);
          if (!open) void load();
        }}
        aria-label={t("notif.open")}
        aria-expanded={open}
        title={t("notif.title")}
        className="relative grid h-9 w-9 place-items-center rounded-full border border-line-strong bg-white text-ink-2 transition hover:border-ink hover:text-ink"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute -top-1 -right-1 inline-flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] leading-4 font-bold text-white ring-2 ring-white tabular-nums">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open && panelPos ? (
        <div
          style={{ position: "fixed", top: panelPos.top, right: panelPos.right, width: panelPos.width }}
          className="animate-toast-in z-50 overflow-hidden rounded-[1.25rem] border border-line bg-white shadow-[0_26px_70px_-24px_#16151a57]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">
              {t("notif.title")}
              {unread > 0 ? (
                <span className="ml-2 rounded-full bg-[#f5f3ff] px-1.5 py-0.5 text-[10px] font-bold text-accent-deep">
                  {t("notif.new", { count: unread })}
                </span>
              ) : null}
            </p>
            <button
              type="button"
              onClick={() => void markAll()}
              disabled={busy || unread === 0}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-accent transition hover:bg-[#f5f3ff] disabled:opacity-40"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {t("notif.markAll")}
            </button>
          </div>

          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {items.length === 0 ? (
              <li className="px-4 py-8 text-center">
                <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-canvas text-mute">
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-semibold text-ink">{t("notif.empty")}</p>
                <p className="mt-1 text-xs leading-relaxed text-mute">{t("notif.emptyText")}</p>
              </li>
            ) : (
              items.map((item) => {
                const Icon = item.kind === "order_sent" ? Send : Package;
                const { title, text } = copy(item);
                return (
                  <li key={item.id} className={`px-4 py-3 ${item.readAt ? "" : "bg-[#f5f3ff]/60"}`}>
                    <div className="flex gap-3">
                      <span
                        className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                          item.readAt ? "bg-canvas text-mute" : "bg-white text-accent ring-1 ring-[#6f42ec24]"
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] leading-snug font-semibold text-ink">{title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed break-words text-mute">{text}</p>
                        <p className="mt-1 text-[10.5px] text-faint">{formatDateTime(item.createdAt, locale)}</p>
                      </div>
                    </div>
                  </li>
                );
              })
            )}
          </ul>

          <div className="border-t border-line bg-paper px-4 py-2.5">
            <Link
              href="/bestellingen"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:text-accent-deep"
            >
              {t("notif.viewOrders")} →
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
