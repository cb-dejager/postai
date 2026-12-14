"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Crown } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { CheckoutAgenda } from "@/components/agenda/checkout-agenda";
import { Card, LinkButton, Spinner } from "@/components/ui";
import { api } from "@/lib/api-client";
import type { CheckoutOutcome } from "@/lib/payments";

export function CheckoutSuccessCard({ outcome, demo }: { outcome: CheckoutOutcome; demo: boolean }) {
  const { t } = useI18n();

  const simulated = outcome.kind === "order" ? outcome.demo : demo;
  const view = (() => {
    if (outcome.kind === "pro") {
      return {
        icon: Crown,
        tone: "bg-accent-100 text-accent-600",
        title: t("checkout.success.proTitle"),
        text: t("checkout.success.proText"),
      };
    }
    if (outcome.kind === "order") {
      if (outcome.status === "paid" || outcome.status === "sent") {
        return {
          icon: CheckCircle2,
          tone: "bg-emerald-50 text-emerald-600",
          title: t(simulated ? "checkout.demoTitle" : "checkout.success.paidTitle"),
          text: t(simulated ? "checkout.demoText" : "checkout.success.paidText"),
        };
      }
      if (outcome.status === "pending_payment") {
        return {
          icon: Clock,
          tone: "bg-amber-50 text-amber-600",
          title: t("checkout.success.pendingTitle"),
          text: t("checkout.success.pendingText"),
        };
      }
      if (outcome.status === "failed" || outcome.status === "cancelled") {
        return {
          icon: AlertTriangle,
          tone: "bg-rose-50 text-rose-600",
          title: t("checkout.success.failedTitle"),
          text: t("checkout.success.failedText"),
        };
      }
    }
    return { icon: AlertTriangle, tone: "bg-slate-100 text-slate-600", title: t("checkout.success.unknown"), text: "" };
  })();

  const Icon = view.icon;

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-10 text-center">
      <Card className="w-full p-8 sm:p-10">
        <span className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl ${view.tone}`}>
          <Icon className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-slate-950">{view.title}</h1>
        {view.text ? <p className="mt-3 text-sm leading-relaxed text-slate-600">{view.text}</p> : null}
        {simulated ? <p className="mt-4 rounded-xl bg-[#f5f3ff] px-3.5 py-2 text-xs font-medium text-accent-deep ring-1 ring-[#6f42ec24]">{t("checkout.demoBanner")}</p> : null}

        {outcome.kind === "order" && <CheckoutAgenda receipt letterId={outcome.letterId} />}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <LinkButton href="/bestellingen">{t("checkout.success.toOrders")}</LinkButton>
          <LinkButton href="/dashboard" variant="outline">
            {t("checkout.success.toDashboard")}
          </LinkButton>
        </div>
      </Card>
    </div>
  );
}

/** Resolves the checkout outcome from `/api/checkout/outcome` inside cookie-blocked iframes. */
export function CheckoutSuccessClient({
  sessionId,
  order,
  plan,
  demo,
}: {
  sessionId?: string;
  order?: string;
  plan?: string;
  demo: boolean;
}) {
  const [outcome, setOutcome] = useState<CheckoutOutcome | null>(null);

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams();
    if (sessionId) qs.set("session_id", sessionId);
    if (order) qs.set("order", order);
    if (plan) qs.set("plan", plan);

    api<{ outcome: CheckoutOutcome }>(`/api/checkout/outcome?${qs.toString()}`)
      .then((data) => {
        if (!cancelled) setOutcome(data.outcome);
      })
      .catch(() => {
        if (!cancelled) setOutcome({ kind: "unknown" });
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId, order, plan]);

  if (!outcome) {
    return (
      <div className="grid place-items-center py-20" aria-busy="true">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  return <CheckoutSuccessCard outcome={outcome} demo={demo} />;
}
