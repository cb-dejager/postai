"use client";

import { useState } from "react";
import { Download, Eye, Package, Plus, RefreshCw, Truck, XCircle } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useToast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Button, Card, EmptyState, IconButton, LinkButton, PageHeader, Skeleton } from "@/components/ui";
import { DinA4PreviewModal } from "@/components/letters/din-a4-preview";
import { FormPreviewModal } from "@/components/forms/form-a4-preview";
import { OrderStatusBadge } from "@/components/status-badges";
import { useCollection } from "@/hooks/use-collection";
import { api, describeError } from "@/lib/api-client";
import { formatDate, slugify } from "@/lib/format";
import { orderSnapshotToPrintableLetter } from "@/lib/letters/layout";
import { downloadLetterPdf } from "@/lib/pdf/din5008-pdf";
import { downloadFormPdf, orderSnapshotToPrintableForm } from "@/lib/pdf/form-pdf";
import { carrierLabelKey, formatMoney } from "@/lib/pricing";
import type { OrderDto } from "@/lib/types";

export function OrdersList() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { items, setItems, status, isLoading, reload } = useCollection<OrderDto>("/api/orders");
  const [pendingCancel, setPendingCancel] = useState<OrderDto | null>(null);
  const [previewOrder, setPreviewOrder] = useState<OrderDto | null>(null);
  const [cancelling, setCancelling] = useState(false);

  async function downloadSnapshot(order: OrderDto) {
    try {
      await downloadLetterPdf(
        orderSnapshotToPrintableLetter(order.snapshot),
        `order-${order.id.slice(0, 8)}-${slugify(order.snapshot.title)}.pdf`,
      );
      toast.success(t("gen.pdfReady"));
    } catch (error) {
      toast.error(describeError(error, t));
    }
  }

  async function confirmCancel() {
    const target = pendingCancel;
    if (!target) return;
    const previous = items;
    setCancelling(true);
    // Optimistic: flip the status right away, roll back on error.
    setItems((current) => current.map((order) => (order.id === target.id ? { ...order, status: "cancelled" } : order)));
    setPendingCancel(null);
    try {
      const updated = await api<OrderDto>(`/api/orders/${target.id}`, { method: "PATCH", json: { action: "cancel" } });
      setItems((current) => current.map((order) => (order.id === target.id ? updated : order)));
      toast.success(t("orders.cancelled"));
    } catch (error) {
      setItems(previous);
      toast.error(describeError(error, t));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("orders.title")}
        description={t("orders.subtitle")}
        actions={
          <LinkButton href="/generator?mode=letter" variant="outline" icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
            {t("nav.generator")}
          </LinkButton>
        }
      />

      {status === "error" ? (
        <EmptyState
          icon={Package}
          title={t("err.generic")}
          action={
            <Button variant="outline" onClick={() => void reload()} icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : isLoading ? (
        <Card className="space-y-4 p-6">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Truck}
          title={t("orders.empty")}
          description={t("orders.emptyText")}
          action={<LinkButton href="/generator?mode=letter">{t("nav.generator")}</LinkButton>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="@container">
            <table aria-label={t("orders.title")} className="block w-full table-fixed text-left text-sm @min-[800px]:table">
              <thead className="hidden bg-paper text-[11px] font-bold tracking-[.09em] text-mute uppercase @min-[800px]:table-header-group">
                <tr>
                  <th scope="col" className="px-5 py-3">{t("orders.colOrder")}</th>
                  <th scope="col" className="w-[24%] px-4 py-3">{t("orders.colMethod")}</th>
                  <th scope="col" className="w-[25%] px-4 py-3">{t("orders.colStatus")}</th>
                  <th scope="col" className="w-[148px] px-4 py-3 text-right">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-line bg-white @min-[800px]:table-row-group">
                {items.map((order) => (
                  <tr key={order.id} className="flex flex-wrap items-center gap-y-2.5 p-4 transition hover:bg-paper/70 @min-[800px]:table-row @min-[800px]:[&>td]:p-4">
                    <td className="min-w-0 basis-full">
                      <button type="button" title={order.snapshot.title} className="block max-w-full truncate font-bold text-ink hover:text-accent" onClick={() => setPreviewOrder(order)}>{order.snapshot.title}</button>
                      <p className="mt-1 truncate text-xs text-mute">{t("orders.to")}: {order.snapshot.recipient.name || t("common.none")}</p>
                      <p className="mt-1 text-xs text-mute">{formatDate(order.createdAt, locale)}{order.paymentMethod === "demo" ? ` · ${t("common.demo")}` : ""}</p>
                    </td>
                    <td className="basis-full text-[13px] text-ink-2">
                      <p>{t(order.shippingMethod === "registered" ? "orders.methodRegistered" : "orders.methodStandard")} · <span className="font-semibold whitespace-nowrap tabular-nums">{formatMoney(order.amountCents, locale)}</span></p>
                      <p className="mt-1 text-xs text-mute">{t(carrierLabelKey(order.carrier))}</p>
                    </td>
                    <td className="min-w-0">
                      <OrderStatusBadge status={order.status} />
                      {order.trackingCode ? <p className="mt-1.5 font-mono text-xs break-all text-ink-2" title={t("orders.tracking")}>{order.trackingCode}</p> : null}
                    </td>
                    <td className="ml-auto">
                      <div className="flex items-center justify-end gap-1">
                        <IconButton label={t("common.preview")} onClick={() => setPreviewOrder(order)}>
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </IconButton>
                        <IconButton label={t("common.downloadPdf")} onClick={() => downloadSnapshot(order)}>
                          <Download className="h-4 w-4" aria-hidden="true" />
                        </IconButton>
                        {order.status === "pending_payment" ? (
                          <IconButton label={t("orders.cancel")} tone="danger" onClick={() => setPendingCancel(order)}>
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                          </IconButton>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={pendingCancel !== null}
        onClose={() => setPendingCancel(null)}
        title={t("orders.cancelTitle")}
        description={t("orders.cancelText")}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPendingCancel(null)}>
              {t("dialog.cancelAction")}
            </Button>
            <Button variant="danger" loading={cancelling} onClick={confirmCancel}>
              {t("orders.cancel")}
            </Button>
          </>
        }
      />

      {previewOrder?.snapshot.kind === "form" ? (
        <FormPreviewModal
          open={previewOrder !== null}
          onClose={() => setPreviewOrder(null)}
          title={previewOrder ? `${t("orders.previewTitle")} · #${previewOrder.id.slice(0, 8).toUpperCase()}` : ""}
          form={previewOrder ? orderSnapshotToPrintableForm(previewOrder.snapshot) : null}
          fileName={previewOrder ? `order-${previewOrder.id.slice(0, 8)}-${slugify(previewOrder.snapshot.title)}.pdf` : "formulier.pdf"}
        />
      ) : (
        <DinA4PreviewModal
          open={previewOrder !== null}
          onClose={() => setPreviewOrder(null)}
          title={previewOrder ? `${t("orders.previewTitle")} · #${previewOrder.id.slice(0, 8).toUpperCase()}` : ""}
          letter={previewOrder ? orderSnapshotToPrintableLetter(previewOrder.snapshot) : null}
          fileName={previewOrder ? `order-${previewOrder.id.slice(0, 8)}-${slugify(previewOrder.snapshot.title)}.pdf` : "brief.pdf"}
        />
      )}
    </div>
  );
}
