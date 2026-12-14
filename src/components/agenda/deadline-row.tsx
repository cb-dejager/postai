"use client";

import Link from "next/link";
import { BellRing, CalendarArrowDown, Check, FileText, Pencil, Undo2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Badge, IconButton } from "@/components/ui";
import { daysUntil, displayDay, isReminderActive } from "@/lib/agenda/dates";
import type { Deadline } from "@/lib/agenda/types";
import { useAgenda } from "./agenda-provider";

export function DeadlineBadge({ item }: { item: Deadline }) {
  const { t, locale } = useI18n();
  const { today } = useAgenda();
  if (item.completedAt) return <Badge tone="success">{t("agenda.done")}</Badge>;
  const delta = daysUntil(today, item.dueOn);
  const label = delta < -1 ? t("agenda.lateDays", { count: -delta })
    : delta === -1 ? t("agenda.late") : delta === 0 ? t("agenda.today") : delta === 1 ? t("agenda.tomorrow")
    : delta <= 14 ? t("agenda.soon", { count: delta }) : displayDay(item.dueOn, locale);
  return (
    <Badge tone={delta < 0 ? "danger" : delta <= 1 ? "warning" : isReminderActive(item, today) ? "brand" : "neutral"} className="whitespace-nowrap">
      {isReminderActive(item, today) && <BellRing size={12} aria-hidden />}{label}
    </Badge>
  );
}

export function CompletionButton({ item }: { item: Deadline }) {
  const { t } = useI18n();
  const { busy, toggle } = useAgenda();
  const action = t(item.completedAt ? "agenda.reopen" : "agenda.finish");
  return (
    <button type="button" onClick={() => toggle(item)} aria-label={`${action}: ${item.title}`} title={action} disabled={busy.has(item.id)}
      className="group/check grid size-9 shrink-0 place-items-center rounded-full transition disabled:opacity-40">
      <span className={`grid size-[22px] place-items-center rounded-full border-[1.5px] transition ${item.completedAt
        ? "border-mint-deep bg-mint-deep text-white group-hover/check:bg-white group-hover/check:text-mint-deep"
        : "border-[#bbb9c3] text-transparent group-hover/check:border-accent group-hover/check:bg-brand-50 group-hover/check:text-accent group-focus-visible/check:text-accent"}`}>
        {item.completedAt && <Undo2 size={13} className="hidden group-hover/check:block" aria-hidden />}
        <Check size={14} strokeWidth={2.8} className={item.completedAt ? "group-hover/check:hidden" : ""} aria-hidden />
      </span>
    </button>
  );
}

export function DeadlineRow({ item, compact = false, onExport }: {
  item: Deadline;
  compact?: boolean;
  onExport?: () => void;
}) {
  const { locale, t } = useI18n();
  const { today, busy, setEditor } = useAgenda();
  const label = displayDay(item.dueOn, locale, "full");
  const open = () => setEditor({ item });
  const active = !item.completedAt;
  const year = item.dueOn.slice(0, 4);
  const isLate = active && item.dueOn < today;
  const back = !active ? "bg-mint text-mint-deep" : isLate ? "bg-rose-50 text-rose-700" : item.dueOn === today ? "bg-accent text-white" : "bg-brand-50 text-accent-deep";
  const context = item.letter?.title ?? item.note;
  return (
    <li className={`@container ${compact ? "py-3.5" : "px-4 py-4 transition hover:bg-paper/60 sm:px-5"}`}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 @min-[470px]:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
        <time dateTime={item.dueOn} title={label} aria-label={label} className={`grid shrink-0 place-content-center gap-0.5 rounded-[14px] text-center leading-none ${compact ? "size-11" : "h-[54px] w-12 self-start @min-[470px]:self-center"} ${back}`}>
          <span className={`font-bold tracking-tight tabular-nums leading-none! ${compact ? "text-[17px]" : "text-xl"}`}>{Number(item.dueOn.slice(-2))}</span>
          <span className="text-[10px] font-bold tracking-[.06em] uppercase">{displayDay(item.dueOn, locale, "shortMonth").replace(".", "")}</span>
        </time>
        <div className={`min-w-0 ${!compact ? "col-span-2 @min-[470px]:col-span-1" : ""}`}>
          <button type="button" title={item.title} aria-haspopup="dialog" onClick={open} disabled={busy.has(item.id)}
            className={`block max-w-full text-left leading-snug font-bold tracking-[-.015em] text-ink transition hover:text-accent-deep ${compact ? "truncate text-sm" : "text-[15px] [overflow-wrap:anywhere]"} ${!active ? "line-through decoration-mint-deep/50" : ""}`}>
            {item.title}
          </button>
          {!compact && <div className="mt-1 text-xs font-medium text-mute">
            <span>{displayDay(item.dueOn, locale, "date")}</span>
            {item.note && <p className="mt-1 break-words leading-relaxed text-ink-2">{item.note}</p>}
          </div>}
          {compact && <p className="mt-1 truncate text-xs text-mute">{year !== today.slice(0, 4) ? `${year} · ` : ""}{context || t("agenda.untied")}</p>}
          {!compact && item.letter && <Link href={`/brieven/${item.letter.id}`} className="mt-1.5 flex w-fit max-w-full items-center gap-1.5 text-xs font-semibold text-accent-deep hover:underline">
            <FileText size={13} aria-hidden className="shrink-0" /><span className="truncate">{item.letter.title}</span>
          </Link>}
        </div>
        <div className={`row-start-2 @min-[470px]:col-start-3 @min-[470px]:row-start-1 ${compact ? "col-start-2" : "col-span-2 col-start-1 @min-[470px]:col-span-1"}`}><DeadlineBadge item={item} /></div>
        <div className={`-mr-1.5 flex items-center gap-0.5 @min-[470px]:self-center ${compact ? "self-start" : "col-start-3 row-start-2 @min-[470px]:col-start-4 @min-[470px]:row-start-1"}`}>
          {!compact && <IconButton label={t("agenda.editItem", { title: item.title })} disabled={busy.has(item.id)} onClick={open}><Pencil size={15} aria-hidden /></IconButton>}
          {onExport && active && <IconButton label={`${t("agenda.icsOne")}: ${item.title}`} onClick={onExport}><CalendarArrowDown size={17} aria-hidden /></IconButton>}
          <CompletionButton item={item} />
        </div>
      </div>
    </li>
  );
}
