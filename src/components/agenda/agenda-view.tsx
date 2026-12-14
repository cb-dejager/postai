"use client";

import { useState } from "react";
import { CalendarDays, CalendarPlus, ChevronDown, Plus, RefreshCw, Search, X } from "lucide-react";
import { useAppUser } from "@/components/auth/app-session";
import { useI18n } from "@/i18n/provider";
import { Button, Card, EmptyState, IconButton, Input, PageHeader, Skeleton } from "@/components/ui";
import { displayDay, monthStart } from "@/lib/agenda/dates";
import type { Deadline } from "@/lib/agenda/types";
import { useAgenda } from "./agenda-provider";
import { CalendarGrid } from "./calendar-grid";
import { CalendarExportCard, CalendarExport } from "./calendar-export";
import { DeadlineRow } from "./deadline-row";

type Filter = "open" | "reminders" | "done";

export function AgendaView() {
  const { t, locale } = useI18n();
  const demo = useAppUser()?.email === "demo@postai.app";
  const { items, status, today, reminders, setEditor, refresh } = useAgenda();
  const [filter, setFilter] = useState<Filter>("open");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [month, setMonth] = useState(monthStart(today));
  const [showCalendar, setShowCalendar] = useState(false);
  const [exporting, setExporting] = useState<Deadline[] | null>(null);

  const done = items.filter((item) => item.completedAt).reverse();
  const open = items.filter((item) => !item.completedAt);
  const available = open.filter((item) => item.dueOn >= today);
  const sets = { open, reminders, done };
  const needle = query.trim().toLowerCase();
  const visible = (selected ? items.filter((item) => item.dueOn === selected) : sets[filter]).filter((item) =>
    !needle || [item.title, item.note, item.letter?.title, item.letter?.recipientName].some((text) => text?.toLowerCase().includes(needle)),
  );

  function choose(day: string) {
    setQuery("");
    setMonth(monthStart(day));
    setSelected(day === selected ? null : day);
    setShowCalendar(false);
  }
  function add() {
    setEditor({
      date: selected ?? today,
      onSaved: (item) => {
        setFilter("open");
        setQuery("");
        setSelected(null);
        setMonth(monthStart(item.dueOn));
      },
    });
  }
  const empty = filter === "open" ? "agenda.empty" : filter === "done" ? "agenda.emptyDone" : "agenda.emptyReminders";
  const emptyBody = filter === "open" ? "agenda.emptyBody" : filter === "done" ? "agenda.emptyDoneBody" : "agenda.emptyRemindersBody";

  return (
    <div className="@container/agenda space-y-6">
      <PageHeader eyebrow={t("nav.sectionMain")} title={t("agenda.title")} description={t(demo ? "agenda.demo" : "agenda.sub")} actions={
        <Button onClick={add} icon={<Plus size={18} aria-hidden />} disabled={status !== "ready"} className="shrink-0 whitespace-nowrap!">{t("agenda.new")}</Button>
      } />
      {status === "error" ? (
        <EmptyState icon={CalendarDays} title={t("err.generic")} action={<Button onClick={refresh} variant="outline" icon={<RefreshCw size={16} aria-hidden />}>{t("common.retry")}</Button>} />
      ) : status === "loading" ? (
        <div aria-busy="true" className="grid grid-cols-1 gap-5 @min-[810px]/agenda:grid-cols-[1fr_310px]"><Skeleton className="h-96 rounded-3xl" /><Skeleton className="h-80 rounded-3xl" /></div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 @min-[810px]/agenda:grid-cols-[minmax(0,1fr)_minmax(310px,32%)] @min-[810px]/agenda:gap-5">
          <div className="min-w-0 @min-[810px]/agenda:col-start-2 @min-[810px]/agenda:row-start-1 @min-[810px]/agenda:row-span-2">
            <button type="button" aria-expanded={showCalendar} aria-controls="date-board" onClick={() => setShowCalendar(!showCalendar)}
              className="flex w-full items-center gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5 text-sm font-semibold text-ink @min-[810px]/agenda:hidden">
              <CalendarDays className="size-4 text-accent" aria-hidden />{t("agenda.calendar")}<span className="ml-auto text-[13px] text-mute first-letter:uppercase">{displayDay(month, locale, "month")}</span>
              <ChevronDown className={`size-4 transition ${showCalendar ? "rotate-180" : ""}`} aria-hidden />
            </button>
            <div id="date-board" className={`mx-auto mt-3 max-w-[400px] @min-[810px]/agenda:mt-0 @min-[810px]/agenda:block ${showCalendar ? "block" : "hidden"}`}>
              <CalendarGrid month={month} selected={selected} changeMonth={(value) => { setMonth(value); setSelected(null); }} select={choose} />
            </div>
            <div className="mt-5 hidden @min-[810px]/agenda:block"><CalendarExportCard entries={available} onExport={() => setExporting(available)} /></div>
          </div>
          <Card className="min-w-0 overflow-hidden @min-[810px]/agenda:col-start-1 @min-[810px]/agenda:row-start-1">
            <div className="space-y-4 border-b border-line p-4 sm:p-5">
              {selected ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-bold tracking-tight text-ink first-letter:uppercase">{displayDay(selected, locale, "full")}</h2>
                  <Button variant="outline" size="sm" onClick={() => { setSelected(null); setQuery(""); }} icon={<X size={14} aria-hidden />}>{t("agenda.resetDay")}</Button>
                </div>
              ) : (
                <div role="group" aria-label={t("common.status")} className="flex flex-wrap items-center justify-between gap-0.5 @min-[430px]/agenda:justify-start @min-[430px]/agenda:gap-1.5">
                  {(["open", "reminders", "done"] as const).map((key) => (
                    <button key={key} type="button" aria-label={`${t(`agenda.${key}`)} (${sets[key].length})`} aria-pressed={filter === key} onClick={() => { setFilter(key); setQuery(""); }}
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 text-xs font-bold transition @min-[430px]/agenda:px-3 sm:text-[13px] ${filter === key ? "bg-graphite text-white shadow-sm" : "text-ink-2 hover:bg-paper"}`}>
                      <span className="@min-[430px]/agenda:hidden">{t(key === "open" ? "agenda.shortOpen" : key === "reminders" ? "agenda.shortReminders" : "agenda.done")}</span>
                      <span className="hidden @min-[430px]/agenda:inline">{t(`agenda.${key}`)}</span>
                      <span className={`${filter === key ? "grid" : "hidden @min-[430px]/agenda:grid"} h-5 min-w-5 place-content-center rounded-full px-1.5 text-[11px] tabular-nums ${filter === key ? "bg-white/20" : key === "reminders" && reminders.length ? "bg-accent-soft text-accent-deep" : "bg-canvas text-mute"}`}>{sets[key].length}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mute" aria-hidden />
                <Input value={query} aria-label={t("agenda.search")} placeholder={t("agenda.search")} onChange={(event) => setQuery(event.target.value)} className="h-11 pr-10 pl-10 text-[13px]! placeholder:text-mute!" />
                {!!query && <IconButton label={t("common.resetSearch")} className="absolute top-1 right-1" onClick={() => setQuery("")}><X size={16} aria-hidden /></IconButton>}
              </div>
            </div>
            {visible.length ? (
              <ul className="divide-y divide-line" aria-label={t("nav.deadlines")}>
                {visible.map((item) => <DeadlineRow key={item.id} item={item} onExport={() => setExporting([item])} />)}
              </ul>
            ) : (
              <div className="p-4 sm:p-5">
                <EmptyState icon={needle ? Search : CalendarDays} title={t(needle ? "agenda.noMatches" : selected ? "agenda.emptyDay" : empty)}
                  description={needle ? t("agenda.noResultsHelp") : selected ? undefined : t(emptyBody)}
                  action={needle ? <Button variant="outline" size="sm" onClick={() => setQuery("")}>{t("agenda.clear")}</Button>
                    : selected || filter === "open" ? <Button onClick={add} variant="secondary" size="sm" icon={<CalendarPlus size={15} aria-hidden />}>{t("agenda.add")}</Button> : undefined} />
              </div>
            )}
          </Card>
          <div className="@min-[810px]/agenda:hidden"><CalendarExportCard entries={available} onExport={() => setExporting(available)} /></div>
        </div>
      )}
      {exporting && <CalendarExport entries={exporting} close={() => setExporting(null)} />}
    </div>
  );
}
