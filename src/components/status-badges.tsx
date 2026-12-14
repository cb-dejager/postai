"use client";

import { Badge, type BadgeTone } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";
import type { LetterStatus, OrderStatus } from "@/lib/types";

const letterTone: Record<LetterStatus, BadgeTone> = {
  draft: "neutral",
  ready: "brand",
  ordered: "warning",
  sent: "success",
};

const letterLabel: Record<LetterStatus, MessageKey> = {
  draft: "letters.statusDraft",
  ready: "letters.statusReady",
  ordered: "letters.statusOrdered",
  sent: "letters.statusSent",
};

export function LetterStatusBadge({ status }: { status: LetterStatus }) {
  const { t } = useI18n();
  return <Badge tone={letterTone[status]}>{t(letterLabel[status])}</Badge>;
}

const orderTone: Record<OrderStatus, BadgeTone> = {
  pending_payment: "warning",
  paid: "info",
  sent: "success",
  cancelled: "neutral",
  failed: "danger",
};

const orderLabel: Record<OrderStatus, MessageKey> = {
  pending_payment: "orders.status.pending_payment",
  paid: "orders.status.paid",
  sent: "orders.status.sent",
  cancelled: "orders.status.cancelled",
  failed: "orders.status.failed",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useI18n();
  return <Badge tone={orderTone[status]}>{t(orderLabel[status])}</Badge>;
}
