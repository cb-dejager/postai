"use client";

import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Card, IconButton } from "@/components/ui";
import { calendarGrid, displayDay, monthStart, shiftMonth, MAX_DATE, MIN_DATE } from "@/lib/agenda/dates";
import { useAgenda } from "./agenda-provider";

function DayDot({ tone }: { tone: "late" | "planned" | "done" }) {
  return <span className={`inline-block size-1.5 shrink-0 rounded-full ${tone === "late" ? "bg-[#df4666]" : tone === "done" ? "bg-emerald-600" : "bg-accent"}`} aria-hidden />;
}

export function CalendarGrid({ month, selected, changeMonth, select }: {
  month: string;
  selected: string | null;
  changeMonth: (month: string) => void;
  select: (day: string) => void;
}) {
  const { locale, t } = useI18n();
  const { today, items } = useAgenda();
  const dates = useMemo(() => calendarGrid(month), [month]);
  const counts = useMemo(() => {
    const map = new Map<string, { total: number; open: number }>();
    for (const item of items) {
      const data = map.get(item.dueOn) ?? { total: 0, open: 0 };
      data.total += 1;
      if (!item.completedAt) data.open += 1;
      map.set(item.dueOn, data);
    }
    return map;
  }, [items]);
  return (
    <Card className="p-4 sm:p-5" role="group" aria-label={t("agenda.calendar")}>
      <div className="flex items-center justify-between gap-2">
        <h2 aria-live="polite" className="text-base font-bold tracking-tight text-ink first-letter:uppercase">{displayDay(month, locale, "month")}</h2>
        <div className="-mr-2 flex shrink-0">
          <IconButton label={t("agenda.prevMonth")} disabled={month <= MIN_DATE} onClick={() => changeMonth(shiftMonth(month, -1))}><ChevronLeft size={17} aria-hidden /></IconButton>
          <IconButton label={t("agenda.nextMonth")} disabled={month >= monthStart(MAX_DATE)} onClick={() => changeMonth(shiftMonth(month, 1))}><ChevronRight size={17} aria-hidden /></IconButton>
        </div>
      </div>
      <div className="mt-3.5 grid grid-cols-7 place-items-center text-[13px] font-semibold tabular-nums">
        {dates.slice(0, 7).map((day) => <span key={day} className="mb-2 text-[11px] font-bold tracking-wide text-mute uppercase" aria-hidden>{displayDay(day, locale, "weekday").slice(0, 2)}</span>)}
        {dates.map((day) => {
          const current = day === today;
          const isSelected = day === selected;
          const count = counts.get(day);
          const inactiveMonth = monthStart(day) !== month;
          const label = displayDay(day, locale, "full");
          const annotation = count ? `${label} · ${t("agenda.dayCount", { count: count.total })}` : label;
          const dot = count && !count.open ? "done" : day < today ? "late" : "planned";
          return (
            <button key={day} type="button" aria-label={annotation} title={annotation} data-day={day} aria-current={current ? "date" : undefined}
              disabled={day < MIN_DATE || day > MAX_DATE} aria-pressed={isSelected} onClick={() => select(day)}
              className={`relative my-[2px] grid aspect-square w-full max-w-[40px] place-items-center rounded-[13px] border transition disabled:opacity-30 ${isSelected
                ? "border-graphite bg-graphite text-white shadow-sm" : current
                  ? "border-accent bg-brand-50 font-extrabold text-accent-deep" : count
                    ? "border-transparent bg-paper font-bold text-ink hover:border-brand-200" : `border-transparent hover:bg-brand-50 hover:text-accent-deep ${inactiveMonth ? "text-faint" : "text-ink-2"}`}`}>
              <span>{Number(day.slice(-2))}</span>
              {count && <span className="absolute bottom-[9%] flex h-1 items-center gap-0.5 [&>span]:size-1">
                <DayDot tone={dot} />{count.total > 1 && <DayDot tone={dot} />}
              </span>}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-line pt-4">
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-mute">
          <span className="inline-flex items-center gap-1.5"><DayDot tone="planned" />{t("agenda.planned")}</span>
          <span className="inline-flex items-center gap-1.5"><DayDot tone="late" />{t("agenda.overdue")}</span>
          <span className="inline-flex items-center gap-1.5"><DayDot tone="done" />{t("agenda.done")}</span>
        </div>
        <button type="button" onClick={() => select(today)} className="text-xs font-bold text-accent-deep hover:underline">{t("agenda.today")}</button>
      </div>
    </Card>
  );
}
