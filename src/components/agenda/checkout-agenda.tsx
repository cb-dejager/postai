"use client";

import Link from "next/link";
import { CalendarClock, ChevronRight } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { daysUntil, displayDay } from "@/lib/agenda/dates";
import { useAgenda } from "./agenda-provider";
import { CompletionButton } from "./deadline-row";

/** Dates are loaded from the private agenda. Never include them in Stripe metadata or the postal snapshot. */
export function CheckoutAgenda({ letterId, receipt = false }: { letterId?: string | null; receipt?: boolean }) {
  const { t, locale } = useI18n();
  const { items, today, setEditor } = useAgenda();
  if (!letterId) return null;
  const pending = items.filter((item) => !item.completedAt && item.letterId === letterId);
  const next = pending[0];
  if (!next) return null;
  const near = !receipt && daysUntil(today, next.dueOn) <= 3;
  return (
    <section className={`rounded-2xl border p-4 text-left text-[13px] ${receipt ? "mt-6" : ""} ${near ? "border-amber-200 bg-amber-50/80" : "border-brand-100 bg-brand-50/60"}`} aria-label={t("nav.agenda")}>
      <h2 className="flex items-start gap-2 font-bold text-ink"><CalendarClock className={`size-4 shrink-0 ${near ? "text-amber-700" : "text-accent"}`} aria-hidden />
        {receipt ? t("agenda.upcoming") : t("agenda.checkoutDate", { date: displayDay(next.dueOn, locale, "long") })}
      </h2>
      <p className="mt-1.5 text-xs leading-relaxed text-ink-2">{t(receipt ? "agenda.afterOrder" : "agenda.delivery")}</p>
      {receipt && <ul className="mt-2 divide-y divide-brand-100">
        {pending.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-2">
            <button type="button" className="min-w-0 text-left font-bold text-ink hover:text-accent-deep" onClick={() => setEditor({ item })}>
              <span className="block break-words">{item.title}</span>
              <time className="text-xs font-medium text-mute" dateTime={item.dueOn}>{displayDay(item.dueOn, locale, "long")}</time>
            </button>
            <CompletionButton item={item} />
          </li>
        ))}
      </ul>}
      <Link className="mt-1.5 inline-flex items-center gap-0.5 text-xs font-bold text-accent-deep hover:underline" href="/agenda">{t("agenda.viewAll")}<ChevronRight size={13} aria-hidden /></Link>
    </section>
  );
}
