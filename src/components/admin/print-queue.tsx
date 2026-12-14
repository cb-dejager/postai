"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Check, CheckCheck, Download, Euro, Eye, FileSpreadsheet, Globe2, Printer, RefreshCw, Search, Send, Truck, X, type LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Badge, Button, Card, EmptyState, Field, IconButton, Input, PageHeader } from "@/components/ui";
import { CountryFlag } from "@/components/ui/flags";
import { useToast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { DinA4PreviewModal } from "@/components/letters/din-a4-preview";
import { FormPreviewModal } from "@/components/forms/form-a4-preview";
import { ApiError, describeError } from "@/lib/api-client";
import { listPrintOrders, shipOrder } from "@/lib/admin-client";
import { downloadOrdersCsv } from "@/lib/csv";
import { formatDateTime, slugify } from "@/lib/format";
import { orderSnapshotToPrintableLetter } from "@/lib/letters/layout";
import { createPrintRun } from "@/lib/pdf/din5008-pdf";
import { createFormPrintRun, orderSnapshotToPrintableForm } from "@/lib/pdf/form-pdf";
import { carrierLabelKey, formatMoney } from "@/lib/pricing";
import type { AdminOrderDto, Country } from "@/lib/types";

type Filter = "paid" | "sent" | "all";
const orderNumber = (order: AdminOrderDto) => `#${order.id.slice(0, 8).toUpperCase()}`;
const fileName = (order: AdminOrderDto) => `print-${order.id.slice(0, 8)}-${slugify(order.snapshot.title)}.pdf`;

function Metric({ icon: Icon, label, children, tone }: { icon: LucideIcon; label: string; children: ReactNode; tone: string }) {
  return (
    <Card className="flex items-center justify-between gap-1.5 p-4 sm:p-5">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-mute sm:text-[13px]">{label}</p>
        <div className="mt-2 text-xl leading-none font-bold tracking-[-0.035em] tabular-nums text-ink sm:text-[26px]">{children}</div>
      </div>
      <span className={`hidden size-10 shrink-0 place-items-center rounded-[14px] sm:grid ${tone}`}><Icon className="size-[19px]" aria-hidden /></span>
    </Card>
  );
}

export function PrintQueue({ initialOrders, onExpire }: { initialOrders: AdminOrderDto[]; onExpire: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [orders, setOrders] = useState(initialOrders);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>("paid");
  const [country, setCountry] = useState<Country | "all">("all");
  const [query, setQuery] = useState("");
  const [selection, setSelection] = useState<string[]>([]);
  const [preview, setPreview] = useState<AdminOrderDto | null>(null);
  const [markTarget, setMarkTarget] = useState<AdminOrderDto | null>(null);
  const [tracking, setTracking] = useState("");
  const [marking, setMarking] = useState(false);
  const [printing, setPrinting] = useState<string | null>(null);

  const metrics = useMemo(() => ({
    paid: orders.filter((o) => o.status === "paid").length,
    sent: orders.filter((o) => o.status === "sent").length,
    amount: orders.reduce((acc, o) => acc + o.amountCents, 0),
    nl: orders.filter((o) => o.snapshot.sender.country === "NL").length,
  }), [orders]);

  const visible = useMemo(() => {
    const needle = query.trim().replace(/^#/, "").toLowerCase();
    return orders.filter((o) => {
      if (filter !== "all" && o.status !== filter) return false;
      if (country !== "all" && o.snapshot.sender.country !== country) return false;
      if (!needle) return true;
      return [o.id, o.customerName, o.customerEmail, o.snapshot.title, o.snapshot.sender.name, o.snapshot.recipient.name,
        o.snapshot.recipient.line1, o.snapshot.recipient.line2, o.trackingCode ?? ""].some((v) => v.toLowerCase().includes(needle));
    });
  }, [orders, filter, country, query]);
  const pending = visible.filter((o) => o.status === "paid");
  const checked = pending.filter((o) => selection.includes(o.id));
  const allChecked = checked.length > 0 && checked.length === pending.length;
  const narrowed = country !== "all" || !!query.trim();

  async function refresh() {
    setLoading(true);
    try {
      const items = await listPrintOrders();
      setOrders(items);
      setSelection([]);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onExpire();
      else toast.error(t("admin.loadFailed"));
    } finally {
      setLoading(false);
    }
  }

  async function print(items: AdminOrderDto[]) {
    if (!items.length || printing) return;
    setPrinting(items.length === 1 ? items[0].id : "bundle");
    try {
      const doc = await createPrintRun(items.map((o) => orderSnapshotToPrintableLetter(o.snapshot)));
      doc.save(items.length === 1 ? fileName(items[0]) : `postai-${new Date().toISOString().slice(0, 10)}-${items.length}.pdf`);
      toast.success(items.length === 1 ? t("admin.pdfDone") : t("admin.bundleOk", { count: items.length }));
    } catch {
      toast.error(t("admin.printFailed"));
    } finally {
      setPrinting(null);
    }
  }

  function exportCsv() {
    downloadOrdersCsv(visible, `postai-orders-${filter}-${new Date().toISOString().slice(0, 10)}.csv`);
    toast.success(t("common.csvReady"));
  }

  async function markSent() {
    const target = markTarget;
    if (!target || marking) return;
    const code = tracking.trim();
    setMarking(true);
    setMarkTarget(null);
    setOrders((rows) => rows.map((o) => o.id === target.id ? { ...o, status: "sent", sentAt: new Date().toISOString(), trackingCode: code || null } : o));
    try {
      const updated = await shipOrder(target.id, code);
      setOrders((rows) => rows.map((o) => o.id === target.id ? { ...o, ...updated } : o));
      setSelection((ids) => ids.filter((id) => id !== target.id));
      toast.success(t("admin.marked"));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) { onExpire(); return; }
      setOrders((rows) => rows.map((o) => o.id === target.id ? target : o));
      if (error instanceof ApiError && error.status === 409) await refresh();
      toast.error(describeError(error, t));
    } finally {
      setMarking(false);
    }
  }

  function reset() {
    setQuery(""); setCountry("all"); setSelection([]);
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t("admin.room")} title={t("admin.title")} description={t("admin.subtitle")} actions={
        <>
          <Button variant="outline" onClick={exportCsv} disabled={!visible.length || marking} icon={<FileSpreadsheet className="size-4" aria-hidden />}>{t("common.exportCsv")}</Button>
          <Button variant="primary" onClick={refresh} loading={loading} disabled={marking} icon={<RefreshCw className="size-4" aria-hidden />}>{t("admin.refresh")}</Button>
        </>
      } />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Metric icon={Printer} label={t("admin.metricToSend")} tone="bg-brand-50 text-accent">{metrics.paid}</Metric>
        <Metric icon={Send} label={t("admin.metricSent")} tone="bg-mint text-mint-deep">{metrics.sent}</Metric>
        <Metric icon={Euro} label={t("admin.total")} tone="bg-[#fef6e7] text-[#8f5b0a]">{formatMoney(metrics.amount, locale)}</Metric>
        <Metric icon={Globe2} label={t("admin.byCountry")} tone="bg-canvas text-ink">
          <span className="inline-flex items-center gap-2">
            <CountryFlag country="NL" label={t("common.country.NL")} />{metrics.nl}<span className="mx-0.5 text-faint">·</span>
            <CountryFlag country="DE" label={t("common.country.DE")} />{orders.length - metrics.nl}
          </span>
        </Metric>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col justify-between gap-4 p-4 sm:p-5 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-1.5">
            {([ ["paid", t("admin.filterPaid"), metrics.paid], ["sent", t("admin.filterSent"), metrics.sent], ["all", t("common.all"), orders.length] ] as const).map(([key, label, count]) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); setSelection([]); }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold sm:px-3.5 sm:text-[13px] ${filter === key ? "bg-graphite text-white" : "text-mute hover:bg-paper hover:text-ink"}`}>
                {label}<span className={`rounded-full px-1.5 text-[11px] tabular-nums ${filter === key ? "bg-white/20" : "bg-canvas"}`}>{count}</span>
              </button>
            ))}
          </div>
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
            <div role="group" aria-label={t("field.country")} className="inline-flex h-9 shrink-0 items-center self-start rounded-full border border-line bg-paper p-0.5">
              {(["all", "NL", "DE"] as const).map((code) => {
                const label = t(code === "all" ? "common.all" : code === "NL" ? "common.country.NL" : "common.country.DE");
                return <button type="button" key={code} aria-label={label} aria-pressed={country === code} title={label}
                  onClick={() => { setCountry(code); setSelection([]); }}
                  className={`inline-flex h-full items-center justify-center rounded-full px-3 text-xs font-semibold ${country === code ? "bg-white text-ink shadow-xs ring-1 ring-line-strong" : "text-mute opacity-75 hover:opacity-100"}`}>
                  {code === "all" ? label : <CountryFlag country={code} />}
                </button>;
              })}
            </div>
            <div className="relative min-w-0 flex-1 sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mute" aria-hidden />
              <Input type="text" aria-label={t("common.search")} className="h-10 rounded-full! pr-9 pl-10 text-[13px]!" value={query} placeholder={t("admin.shortSearch")} onChange={(e) => { setQuery(e.target.value); setSelection([]); }} />
              {query ? <IconButton label={t("common.resetSearch")} className="absolute top-0.5 right-1" onClick={() => { setQuery(""); setSelection([]); }}><X className="size-3.5" aria-hidden /></IconButton> : null}
            </div>
          </div>
        </div>
        {checked.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-100 bg-brand-50 px-5 py-3 text-sm">
            <div className="flex flex-wrap items-center gap-3">
              <strong className="text-accent-deep">{t("admin.selected", { count: checked.length })}</strong>
              <button type="button" className="text-xs font-semibold underline underline-offset-2" onClick={() => setSelection([])}>{t("admin.clear")}</button>
            </div>
            <Button size="sm" variant="accent" loading={!!printing} disabled={marking} icon={<Printer className="size-4" aria-hidden />} onClick={() => print(checked)}>
              {checked.length > 1 ? t("admin.bundle") : t("admin.downloadPdf")}
            </Button>
            {checked.length > 1 && <p className="basis-full text-xs text-ink-2">{t("admin.bundleHelp")}</p>}
          </div>
        )}

        {!visible.length ? (
          <div className="p-5 pt-0">
            <EmptyState icon={Truck} title={narrowed ? t("common.noResults") : t(!orders.length ? "admin.empty" : filter === "paid" ? "admin.done" : "admin.noSent")}
              description={!narrowed && filter !== "sent" ? t("admin.emptyText") : undefined}
              action={narrowed ? <Button variant="outline" size="sm" onClick={reset}>{t("admin.clearFilters")}</Button> : undefined} />
          </div>
        ) : (
          <table className="block w-full table-fixed border-t border-line text-left text-sm lg:table" aria-label={t("admin.title")}>
            <thead className="block bg-paper text-[11px] tracking-[.08em] text-mute uppercase lg:table-header-group">
              <tr className={`${pending.length ? "block" : "hidden"} lg:table-row`}>
                <th className="block py-3 pl-5 lg:table-cell lg:w-12">
                  {!!pending.length && <label className="inline-flex items-center gap-2 align-middle">
                    <input type="checkbox" className="size-4 accent-accent" aria-label={t("admin.selectAll")}
                      ref={(node) => { if (node) node.indeterminate = !!checked.length && !allChecked; }}
                      checked={allChecked} onChange={() => setSelection(allChecked ? [] : pending.map((o) => o.id))} />
                    <span className="text-xs font-semibold tracking-normal normal-case lg:hidden">{t("admin.selectAll")}</span>
                  </label>}
                </th>
                <th className="hidden py-3 pr-3 lg:table-cell">{t("admin.colOrder")} / {t("admin.colCustomer")}</th>
                <th className="hidden py-3 pr-3 lg:table-cell">{t("admin.colRecipient")}</th>
                <th className="hidden w-[17%] py-3 pr-3 lg:table-cell">{t("admin.colMethod")}</th>
                <th className="hidden w-[15%] py-3 pr-3 lg:table-cell">{t("common.status")}</th>
                <th className="hidden w-[242px] py-3 pr-5 text-right lg:table-cell">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="block lg:table-row-group">
              {visible.map((order) => {
                const { sender, recipient } = order.snapshot;
                const selected = selection.includes(order.id);
                const paid = order.status === "paid";
                return (
                  <tr key={order.id} className={`relative grid grid-cols-2 items-start gap-4 border-t border-line p-5 align-middle sm:grid-cols-3 lg:table-row lg:p-0 ${selected ? "bg-brand-50/60" : "hover:bg-paper/60"}`}>
                    <td className="absolute top-5 right-5 lg:static lg:py-4 lg:pl-5">
                      {paid && <input type="checkbox" className="size-4 align-middle accent-accent" aria-label={t("admin.selectOne", { id: orderNumber(order) })}
                        checked={selected} onChange={() => setSelection((ids) => selected ? ids.filter((id) => id !== order.id) : [...ids, order.id])} />}
                    </td>
                    <td className="col-span-full min-w-0 pr-7 lg:py-4 lg:pr-4">
                      <button type="button" onClick={() => setPreview(order)} className="block max-w-full truncate text-left text-[14px] font-bold text-ink hover:text-accent" title={order.snapshot.title}>
                        {order.snapshot.title}
                      </button>
                      <p className="mt-1 truncate text-xs font-medium text-ink-2" title={order.customerEmail}>{order.customerName}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-mute">
                        <span className="font-mono">{orderNumber(order)}</span>{order.paymentMethod === "demo" && <Badge>{t("common.demo")}</Badge>}
                      </p>
                    </td>
                    <td className="col-span-full min-w-0 break-words sm:col-span-1 lg:py-4 lg:pr-4">
                      <p className="text-[13px] font-semibold text-ink">{recipient.name}</p>
                      <p className="mt-1 text-xs leading-relaxed text-mute">{recipient.line1}<br />{recipient.line2}</p>
                    </td>
                    <td className="min-w-0 lg:py-4 lg:pr-3">
                      <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                        <CountryFlag country={sender.country} label={t(sender.country === "NL" ? "common.country.NL" : "common.country.DE")} />
                        {t(carrierLabelKey(order.carrier))}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-mute">{t(order.shippingMethod === "registered" ? "orders.methodRegistered" : "orders.methodStandard")} · <span className="whitespace-nowrap">{formatMoney(order.amountCents, locale)}</span></p>
                    </td>
                    <td className="min-w-0 lg:py-4 lg:pr-2">
                      <Badge tone={paid ? "brand" : "success"}><Check className="size-3" aria-hidden />{t(paid ? "admin.paid" : "admin.filterSent")}</Badge>
                      <p className="mt-1.5 text-xs text-mute">{formatDateTime(paid ? order.paidAt : order.sentAt, locale)}</p>
                      {order.trackingCode ? <p className="mt-1 break-all font-mono text-[11px]">{order.trackingCode}</p> : null}
                    </td>
                    <td className="col-span-full lg:py-4 lg:pr-5">
                      <div className="flex flex-wrap items-center gap-1.5 max-lg:border-t max-lg:border-line max-lg:pt-3 lg:justify-end">
                        <IconButton label={t("common.preview")} className="border border-line bg-white" onClick={() => setPreview(order)}><Eye className="size-4" aria-hidden /></IconButton>
                        <IconButton label={t("admin.downloadPdf")} className="border border-line bg-white" disabled={!!printing} onClick={() => print([order])}>
                          {printing === order.id ? <RefreshCw className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
                        </IconButton>
                        {paid && <Button size="sm" className="ml-auto lg:ml-0" onClick={() => { setTracking(""); setMarkTarget(order); }} disabled={marking || loading} title={t("admin.markSent")} aria-label={t("admin.markSent")} icon={<CheckCheck className="size-3.5" aria-hidden />}>
                          {t("admin.sentAction")}
                        </Button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
      <p className="flex gap-2 text-xs text-mute"><Printer className="size-4 shrink-0" aria-hidden />{t("admin.printHint")}</p>

      <Modal open={markTarget !== null} onClose={() => setMarkTarget(null)} title={t("admin.markSentTitle")} size="sm"
        description={markTarget ? t("admin.confirm", { carrier: t(carrierLabelKey(markTarget.carrier)) }) : undefined}
        footer={<><Button variant="outline" onClick={() => setMarkTarget(null)}>{t("common.cancel")}</Button><Button form="send-one" type="submit" icon={<Send className="size-4" aria-hidden />}>{t("admin.markSent")}</Button></>}>
        {markTarget && <form id="send-one" onSubmit={(e) => { e.preventDefault(); void markSent(); }} className="space-y-4">
          <div className="rounded-2xl border border-line bg-paper p-4 text-sm break-words">
            <p className="font-semibold text-ink">{orderNumber(markTarget)} · {markTarget.snapshot.recipient.name}</p>
            <p className="mt-1 text-mute">{markTarget.snapshot.title}</p>
          </div>
          <Field label={t("admin.trackingLabel")} htmlFor="tracking" hint={t("common.optional")}>
            <Input id="tracking" autoComplete="off" value={tracking} maxLength={60} onChange={(e) => setTracking(e.target.value)} placeholder="RR123456789DE" />
          </Field>
        </form>}
      </Modal>
      {preview?.snapshot.kind === "form" ? (
        <FormPreviewModal open={preview !== null} onClose={() => setPreview(null)} title={preview ? `${orderNumber(preview)} · ${preview.snapshot.title}` : ""}
          form={preview ? orderSnapshotToPrintableForm(preview.snapshot) : null} fileName={preview ? fileName(preview) : "formulier.pdf"} />
      ) : (
        <DinA4PreviewModal open={preview !== null} onClose={() => setPreview(null)} title={preview ? `${orderNumber(preview)} · ${preview.snapshot.title}` : ""}
          letter={preview ? orderSnapshotToPrintableLetter(preview.snapshot) : null} fileName={preview ? fileName(preview) : "brief.pdf"} />
      )}
    </div>
  );
}
