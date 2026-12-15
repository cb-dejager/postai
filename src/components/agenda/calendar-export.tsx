"use client";

import { useState } from "react";
import { CalendarArrowDown, CalendarCheck, Download, Info } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Button, Card } from "@/components/ui";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { downloadCalendar, type CalendarEntry } from "@/lib/agenda/ical";
import { displayDay } from "@/lib/agenda/dates";

export function CalendarExportCard({ entries, onExport }: { entries: CalendarEntry[]; onExport: () => void }) {
  const { t } = useI18n();
  return (
    <Card className="relative isolate overflow-hidden bg-gradient-to-br from-white via-brand-50/60 to-brand-100 p-5">
      <span aria-hidden="true" className="pointer-events-none absolute top-3 right-3 -z-10 grid size-14 place-items-center rounded-2xl bg-brand-50 text-accent ring-1 ring-accent/10"><CalendarCheck className="size-8" strokeWidth={1.6} /></span>
      <div className="flex min-h-[66px] items-center pr-[76px]">
        <h2 className="text-[1.1rem] leading-tight font-bold tracking-[-.025em] text-ink">{t("agenda.inYourCalendar")}</h2>
      </div>
      <p className="mt-2.5 text-[13px] leading-relaxed text-mute">{t(entries.length ? "agenda.icsHelp" : "agenda.icsEmpty")}</p>
      <Button size="sm" variant="outline" className="mt-4" disabled={!entries.length} icon={<CalendarArrowDown className="size-4 text-accent" aria-hidden />} onClick={onExport}>
        {t("agenda.ics")}
      </Button>
    </Card>
  );
}

/** Explicit review step. The calendar is generated locally and sent to the user's chosen app only by import. */
export function CalendarExport({ entries, close }: { entries: CalendarEntry[]; close: () => void }) {
  const { locale, t } = useI18n();
  const toast = useToast();
  const [hideTitles, setHideTitles] = useState(false);
  function exportFile() {
    try {
      const selected = hideTitles ? entries.map((entry) => ({ ...entry, title: t("agenda.privateTitle") })) : entries;
      downloadCalendar(selected);
      close();
      toast.success(t("agenda.icsDownloaded"));
    } catch {
      toast.error(t("err.generic"));
    }
  }
  return (
    <Modal open onClose={close} title={t("agenda.icsModal")} description={t("agenda.icsPrivate")} footer={<>
      <Button variant="outline" onClick={close}>{t("common.cancel")}</Button>
      <Button onClick={exportFile} icon={<Download className="size-4" aria-hidden />}>{t("agenda.icsFile")}</Button>
    </>}>
      <div className="space-y-4 text-sm text-ink-2">
        <div className="space-y-3 rounded-2xl border border-line bg-paper p-4">
          <p className="font-bold text-ink">{t("agenda.icsCount", { count: entries.length })}</p>
          <ul className="max-h-36 space-y-2 overflow-auto">
            {entries.map((entry) => <li key={entry.id} className="flex gap-3 text-[13px]">
              <time dateTime={entry.dueOn} className="shrink-0 text-mute tabular-nums">{displayDay(entry.dueOn, locale)}</time>
              <span className="truncate">{hideTitles ? t("agenda.privateTitle") : entry.title}</span>
            </li>)}
          </ul>
        </div>
        <label className="flex items-center gap-2.5 font-semibold">
          <input type="checkbox" checked={hideTitles} onChange={(event) => setHideTitles(event.target.checked)} className="size-4 shrink-0" />
          {t("agenda.onlyDates")}
        </label>
        <div className="flex items-start gap-2.5 rounded-2xl bg-brand-50 p-4 text-xs leading-relaxed">
          <Info className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
          <div className="space-y-1.5"><p>{t("agenda.icsLimit")}</p><p>{t("agenda.icsTime")}</p></div>
        </div>
      </div>
    </Modal>
  );
}
