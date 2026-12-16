"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertTriangle, Check, CreditCard, FileText, Lock, Mail, Plus, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useAppUser } from "@/components/auth/app-session";
import { useToast } from "@/components/ui/toast";
import { Badge, Button, Card, EmptyState, Kicker, LinkButton, PageHeader, Skeleton } from "@/components/ui";
import { LetterStatusBadge } from "@/components/status-badges";
import { SenderSelect } from "@/components/profiles/sender-select";
import { useCollection } from "@/hooks/use-collection";
import { storedSenderKey, useSenderProfiles } from "@/hooks/use-sender-profiles";
import { CheckoutAgenda } from "@/components/agenda/checkout-agenda";
import { fulfillmentIssue } from "@/lib/letters/preflight";
import { useLetterLink } from "@/hooks/use-letter-link";
import { api, describeError } from "@/lib/api-client";
import { isProfileComplete } from "@/lib/profile/repository";
import { PRO_PRICE_CENTS, SHIPPING_PRICES_CENTS, carrierForCountry, formatMoney } from "@/lib/pricing";
import type { LetterDto, PlanType, ShippingMethod } from "@/lib/types";

export function CheckoutView({
  initialLetterId,
  initialProfileId,
  cancelled,
  demoMode,
  paymentsReady,
  plan,
}: {
  initialLetterId?: string;
  initialProfileId?: string;
  cancelled: boolean;
  demoMode: boolean;
  paymentsReady: boolean;
  plan?: PlanType;
}) {
  const { t, locale } = useI18n();
  const appUser = useAppUser();
  const simulated = demoMode;
  const activePlan: PlanType = plan ?? appUser?.plan ?? "free";
  const toast = useToast();
  const router = useRouter();
  const letters = useCollection<LetterDto>("/api/letters");

  const [chosenLetterId, setChosenLetterId] = useState<string | undefined>(initialLetterId);
  const initialShipping = useSearchParams().get("shipping");
  const [method, setMethod] = useState<ShippingMethod>(initialShipping === "registered" ? "registered" : "standard");
  const [paying, setPaying] = useState<null | "letter" | "pro">(null);

  const selectable = useMemo(
    () => letters.items.filter((letter) => letter.status === "draft" || letter.status === "ready"),
    [letters.items],
  );
  const selected = chosenLetterId ? selectable.find((letter) => letter.id === chosenLetterId) : selectable[0];

  const key = storedSenderKey(selected, selected?.id === initialLetterId ? initialProfileId : undefined);
  const senders = useSenderProfiles(key, selected?.id ?? "checkout");
  const profile = senders.activeProfile;
  const profileReady = senders.ready && isProfileComplete(profile);
  const issue = selected?.senderMissing ? "sender_missing" : selected ? fulfillmentIssue(selected) : null;
  const letterLink = useLetterLink(senders.selectedKey);
  const amount = SHIPPING_PRICES_CENTS[method];
  const carrier = carrierForCountry(profile.country);
  const carrierName = carrier === "postnl" ? "PostNL" : "Deutsche Post";

  function openCheckout(result: { url: string; demo?: boolean }) {
    // A hard navigation would discard a memory-only session in a restricted iframe.
    if (result.demo) {
      const url = new URL(result.url, window.location.origin);
      if (url.pathname !== "/checkout/success") throw new Error("Invalid return URL");
      router.push(`/checkout/success${url.search}`);
      return;
    }
    window.location.assign(result.url);
  }

  async function pay() {
    if (!selected || !profileReady || issue) return;
    setPaying("letter");
    try {
      const result = await api<{ url: string; demo?: boolean }>("/api/checkout", {
        method: "POST",
        json: {
          kind: "letter",
          letterId: selected.id,
          shippingMethod: method,
          sender: senders.sender,
        },
      });
      openCheckout(result);
    } catch (error) {
      toast.error(describeError(error, t));
      setPaying(null);
    }
  }

  async function subscribe() {
    setPaying("pro");
    try {
      const result = await api<{ url: string; demo?: boolean }>("/api/checkout", { method: "POST", json: { kind: "subscription" } });
      openCheckout(result);
    } catch (error) {
      toast.error(describeError(error, t));
      setPaying(null);
    }
  }

  const shippingOptions: Array<{
    key: ShippingMethod;
    title: string;
    text: string;
    icon: typeof Mail;
  }> = [
    { key: "standard", title: t("checkout.standardTitle"), text: t("checkout.standardText"), icon: Mail },
    { key: "registered", title: t("checkout.registeredTitle"), text: t("checkout.registeredText"), icon: ShieldCheck },
  ];

  return (
    <div className="space-y-8">
      <PageHeader title={t("checkout.title")} description={t(simulated ? "checkout.demoSubtitle" : "checkout.subtitle")} />

      {cancelled ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-900">{t("checkout.cancelled")}</div>
      ) : null}

      {!paymentsReady ? (
        <div role="alert" className="flex items-start gap-3 rounded-[1.2rem] border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{locale === "de" ? "Zahlungen sind noch nicht verfügbar: erforderlich sind ein Live-Stripe-Schlüssel (sk_live_), Webhook-Einstellungen und ein signiertes Testereignis. Verwalten Sie dies unter " : "Betalingen zijn nog niet beschikbaar: een live Stripe-sleutel (sk_live_), webhook-instellingen en een ondertekend testevent zijn vereist. Beheer dit via "}<Link className="font-semibold underline underline-offset-2" href="/admin#stripe">{locale === "de" ? "Systemeinstellungen → Stripe" : "Systeeminstellingen → Stripe"}</Link>{locale === "de" ? ". Es wird keine echte Zahlung gestartet, bevor die Prüfung erfolgreich ist." : ". Er wordt geen echte betaling gestart voordat de controle slaagt."}</span>
        </div>
      ) : null}
      {simulated ? (
        <div className="flex items-start gap-3 rounded-[1.2rem] border border-[#6f42ec29] bg-[#f5f3ff] px-5 py-4 text-sm text-ink-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          {locale === "de" ? "Demokonto: Dies ist ausschließlich eine lokale Beispielzahlung und keine echte Zahlung." : "Demo-account: dit is uitsluitend een lokale voorbeeldbetaling en geen echte betaling."}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 min-[1120px]:grid-cols-[minmax(0,1.8fr)_minmax(290px,1fr)]">
        <div className="min-w-0 space-y-6">
          {/* 1. Letter */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-950">{t("checkout.selectLetter")}</h2>
                <p className="text-sm text-slate-500">{t("checkout.selectLetterText")}</p>
              </div>
            </div>

            <div className="mt-5">
              {letters.isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-16 w-full rounded-xl" />
                  <Skeleton className="h-16 w-full rounded-xl" />
                </div>
              ) : selectable.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title={t("checkout.noLetters")}
                  action={<LinkButton href="/generator?mode=letter" icon={<Plus className="h-4 w-4" aria-hidden="true" />}>{t("checkout.noLetterCta")}</LinkButton>}
                />
              ) : (
                <div role="radiogroup" aria-label={t("checkout.selectLetter")} className="grid grid-cols-1 gap-3">
                  {!selected && <p role="alert" className="text-sm text-rose-800">{t("letters.notFound")}. {t("checkout.selectLetterText")}</p>}
                  {selectable.map((letter) => {
                    const active = selected?.id === letter.id;
                    return (
                      <button
                        key={letter.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setChosenLetterId(letter.id)}
                        className={`flex min-w-0 items-center gap-2.5 rounded-[1.1rem] sm:gap-4 border p-4 text-left transition ${
                          active
                            ? "border-accent bg-[#f5f3ff]/80 shadow-[0_0_0_3px_#7c5cf51f]"
                            : "border-line bg-white hover:border-line-strong"
                        }`}
                      >
                        <span
                          className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                            active ? "border-brand-600 bg-brand-600" : "border-slate-300 bg-white"
                          }`}
                        >
                          {active ? <Check className="h-3 w-3 text-white" aria-hidden="true" /> : null}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm font-bold text-ink sm:text-base">{letter.title || t("letters.untitled")}</p>
                          <p className="truncate text-xs text-slate-500">
                            {letter.recipientName || t("common.none")} · {letter.subject || t("common.none")}
                          </p>
                        </div>
                        {letter.kind === "form" ? (
                          <Badge tone="brand" className="hidden shrink-0 sm:inline-flex">{t("form.badge")}</Badge>
                        ) : null}
                        <span className="hidden sm:block"><LetterStatusBadge status={letter.status} /></span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>

          {/* 2. Shipping */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
                <Truck className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-semibold text-slate-950">{t("checkout.shippingTitle")}</h2>
            </div>

            <div role="radiogroup" aria-label={t("checkout.shippingTitle")} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {shippingOptions.map((option) => {
                const active = method === option.key;
                const Icon = option.icon;
                const price = SHIPPING_PRICES_CENTS[option.key];
                return (
                  <button
                    key={option.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setMethod(option.key)}
                    className={`relative flex flex-col rounded-[1.25rem] border p-5 text-left transition ${
                      active
                        ? "border-accent bg-[#f5f3ff]/80 shadow-[0_0_0_3px_#7c5cf51f]"
                        : "border-line bg-white hover:border-line-strong"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${active ? "bg-accent text-white" : "bg-paper text-ink-2"}`}>
                        <Icon className="size-5" aria-hidden />
                      </span>
                      {option.key === "registered" && <Badge tone="accent" className="max-w-[12rem] text-center">{t("checkout.recommended")}</Badge>}
                    </div>
                    <p className="mt-4 font-semibold text-slate-950">{option.title}</p>
                    <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600">{option.text}</p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-1 border-t border-slate-200/80 pt-4">
                      <span className="text-xs text-slate-500">{t("checkout.carrierFor", { carrier: carrierName })}</span>
                      <span className="text-xl font-semibold whitespace-nowrap text-slate-950">{formatMoney(price, locale)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Pro upsell */}
          <div
            id="pro"
            className="store-pcard-popular scroll-mt-24 relative overflow-hidden p-6 sm:p-7"
          >
            <div className="relative flex flex-wrap items-center justify-between gap-5">
              <div className="max-w-md flex-[1_0_200px]">
                <span className="eyebrow">Pro</span>
                <h2 className="mt-2.5 text-lg font-semibold tracking-[-0.02em] text-ink">{t("checkout.proTitle")}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-mute">{t("checkout.proText")}</p>
              </div>
              {activePlan === "pro" ? (
                <Badge tone="success" className="self-start">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Pro
                </Badge>
              ) : (
                <Button
                  variant="primary"
                  size="lg"
                  loading={paying === "pro"}
                  disabled={paying !== null || (!paymentsReady && !simulated)}
                  onClick={subscribe}
                  className="shrink-0"
                >
                  {t("checkout.proCta", { price: formatMoney(PRO_PRICE_CENTS, locale) })}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Summary */}
        <aside className="min-w-0 [overflow-wrap:anywhere] min-[1120px]:sticky min-[1120px]:top-6 min-[1120px]:self-start">
          <Card className="space-y-5 p-5 sm:p-6">
            <Kicker>{t("checkout.summary")}</Kicker>

            {!selected?.senderMissing && (senders.options.length > 1 || senders.missing) ? (
              <div className="space-y-1.5">
                <label htmlFor="checkout-sender" className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                  {t("gen.senderSelect")}
                </label>
                <SenderSelect
                  id="checkout-sender"
                  options={senders.options}
                  value={senders.selectedKey}
                  onChange={(value) => { senders.setSelectedKey(value); toast.info(t("sender.review")); }}
                  disabled={paying !== null}
                />
              </div>
            ) : null}

            <div className="space-y-4 text-sm">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{t("checkout.summaryLetter")}</p>
                <p className="mt-1 font-semibold text-slate-900">{selected?.title ?? t("common.none")}</p>
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(126px,100%),1fr))] gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{t("checkout.sender")}</p>
                  <p className="mt-1 text-slate-700">{profile.fullName || t("common.none")}</p>
                  <p className="text-slate-500">{profile.street}</p>
                  <p className="text-slate-500">
                    {profile.postalCode} {profile.city}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{t("checkout.recipient")}</p>
                  <p className="mt-1 text-slate-700">{selected?.recipientName || t("common.none")}</p>
                  <p className="text-slate-500">{selected?.recipientLine1}</p>
                  <p className="text-slate-500">{selected?.recipientLine2}</p>
                </div>
              </div>
            </div>

            <CheckoutAgenda letterId={selected?.id} />
            {issue && selected && (
              <div role="alert" className="space-y-2 rounded-xl border border-rose-100 bg-rose-50 p-3.5 text-[13px] leading-relaxed text-rose-800">
                <p>{t(`err.${issue}`)}</p>
                <Link className="font-bold underline underline-offset-2" href={letterLink(`/brieven/${selected.id}`)}>{t("agenda.editLetter")}</Link>
              </div>
            )}

            <div className="space-y-2 border-t border-slate-200 pt-5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>
                  {t("checkout.shipping")} · {t(method === "registered" ? "orders.methodRegistered" : "orders.methodStandard")}
                </span>
                <span>{formatMoney(amount, locale)}</span>
              </div>
              <div className="flex items-center justify-between pt-1 text-base font-semibold text-slate-950">
                <span>{t("checkout.total")}</span>
                <span>{formatMoney(amount, locale)}</span>
              </div>
              <p className="text-xs text-slate-500">{t("checkout.vatNote")}</p>
            </div>

            {!profileReady && !senders.missing && !senders.loading ? (
              <p className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {t("checkout.senderMissing")}{" "}
                  <Link href="/profiel" className="underline underline-offset-2">
                    {t("gen.profileLink")}
                  </Link>
                </span>
              </p>
            ) : null}

            {/* Wallet shortcuts: the same Stripe Checkout session, where Apple Pay
                and Google Pay complete the payment on supported devices. */}
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="lg"
                variant="outline"
                className="w-full"
                loading={paying === "letter"}
                disabled={!selected || !!issue || !profileReady || paying !== null || (!paymentsReady && !simulated)}
                onClick={pay}
                icon={<ApplePayIcon />}
              >
                Apple&nbsp;Pay
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="w-full"
                loading={paying === "letter"}
                disabled={!selected || !!issue || !profileReady || paying !== null || (!paymentsReady && !simulated)}
                onClick={pay}
                icon={<GooglePayIcon />}
              >
                Google&nbsp;Pay
              </Button>
            </div>

            <Button
              size="lg"
              variant="accent"
              className="w-full"
              loading={paying === "letter"}
              disabled={!selected || !!issue || !profileReady || paying !== null || (!paymentsReady && !simulated)}
              onClick={pay}
              icon={<Lock className="h-4 w-4" aria-hidden="true" />}
            >
              {t(simulated ? "checkout.demoButton" : "checkout.payButton", { amount: formatMoney(amount, locale) })}
            </Button>

            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {["iDEAL", "Apple Pay", "Google Pay", "PayPal", "SEPA", "Creditcard"].map((label) => (
                  <span key={label} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700">
                    <CreditCard className="h-3 w-3" aria-hidden="true" />
                    {label}
                  </span>
                ))}
              </div>
              {!simulated && <p className="text-xs leading-relaxed text-mute">{t("checkout.secureNote")}</p>}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function ApplePayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.47 2.2-1.23 3.01-.79.84-2.07 1.49-3.11 1.4-.13-1.1.45-2.28 1.19-3.05.79-.83 2.15-1.45 3.15-1.36Zm4.425 7.27c-.16.1-2.42 1.39-2.39 4.14.03 3.27 2.86 4.36 2.89 4.37-.02.07-.45 1.55-1.49 3.07-1.04 1.52-2.13 3.03-3.83 3.06-1.67.03-2.21-.99-4.11-.99-1.9 0-2.49.96-4.06 1.02-1.64.06-2.9-1.64-3.95-3.15C1.66 16.98.28 11.53 2.28 8.17c1-1.67 2.78-2.73 4.7-2.76 1.61-.03 3.13 1.08 4.11 1.08.98 0 2.81-1.33 4.75-1.13.81.03 3.1.33 4.56 2.47-.12.07-3.63 2.12-3.62 6.01.03 4.67 4.09 6.29 4.13 6.31-.03.11-.65 2.21-2.15 4.37-1.34 1.92-2.73 3.83-4.93 3.87-2.16.04-2.86-1.28-5.37-1.28s-3.28 1.24-5.39 1.32c-2.14.07-3.77-2.07-5.13-3.98-2.76-3.89-4.87-11-2.04-15.8 1.4-2.38 3.92-3.89 6.66-3.92 2.07-.04 4.02 1.4 5.3 1.4 1.27 0 3.64-1.73 6.14-1.48.84.03 3.62.34 5.33 2.58Z" />
    </svg>
  );
}

function GooglePayIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65Z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19Z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
    </svg>
  );
}
