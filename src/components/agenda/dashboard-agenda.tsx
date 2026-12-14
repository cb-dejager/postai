"use client";

import Link from "next/link";
import { CalendarDays, ChevronRight, Plus, RefreshCw } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Button, Card, EmptyState, IconButton, Skeleton } from "@/components/ui";
import { useAgenda } from "./agenda-provider";
import { DeadlineRow } from "./deadline-row";

export function DashboardAgenda() {
  const { t } = useI18n();
  const { status, items, setEditor, refresh } = useAgenda();
  const upcoming = items.filter((row) => !row.completedAt).slice(0, 4);
  return (
    <Card className="min-w-0 p-5 sm:p-6">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <h2 className="inline-flex items-center gap-2 font-bold tracking-tight text-ink">
          <CalendarDays className="size-[18px] text-accent" aria-hidden />{t("agenda.upcoming")}
        </h2>
        <div className="flex items-center gap-2">
          <Link href="/agenda" className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-accent-deep hover:underline">{t("agenda.viewAll")}<ChevronRight className="size-3.5" aria-hidden /></Link>
          <IconButton label={t("agenda.new")} className="size-8! border border-line bg-white text-ink" disabled={status !== "ready"} onClick={() => setEditor({})}><Plus className="size-4" aria-hidden /></IconButton>
        </div>
      </div>
      {status === "loading" ? <div className="mt-3 space-y-3" aria-busy="true">{[1, 2, 3, 4].map((k) => <Skeleton key={k} className="h-14" />)}</div>
        : status === "error" ? <EmptyState icon={RefreshCw} title={t("err.generic")} action={<Button variant="outline" size="sm" onClick={refresh}>{t("common.retry")}</Button>} />
        : !upcoming.length ? <div className="pt-4"><EmptyState icon={CalendarDays} title={t("agenda.empty")} description={t("agenda.emptyBody")} action={<Button variant="secondary" size="sm" onClick={() => setEditor({})}>{t("agenda.add")}</Button>} /></div>
        : <ul className="divide-y divide-line">{upcoming.map((item) => <DeadlineRow key={item.id} compact item={item} />)}</ul>}
    </Card>
  );
}
