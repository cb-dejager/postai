"use client";

import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeftRight,
  ArrowRight,
  Briefcase,
  Calculator,
  Check,
  CreditCard,
  Globe2,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";
import { FlagPair } from "@/components/ui/flags";
import { BrandMark, usePublicSession } from "@/components/layout/marketing-shell";
import { AgendaExample } from "./agenda-example";
import { DemoAction, PostHero } from "./post-hero";
import { PRO_PRICE_CENTS, SHIPPING_PRICES_CENTS, formatMoney } from "@/lib/pricing";

const audiences = [
  { icon: Globe2, title: "landing.aud1Title", text: "landing.aud1Text" },
  { icon: ArrowLeftRight, title: "landing.aud2Title", text: "landing.aud2Text" },
  { icon: Calculator, title: "landing.aud3Title", text: "landing.aud3Text" },
  { icon: Briefcase, title: "landing.aud4Title", text: "landing.aud4Text" },
] as const;

export function LandingPage() {
  const { t, locale } = useI18n();
  const signedIn = usePublicSession();
  const registerHref = (next: string) => signedIn ? next : `/login?mode=register&next=${encodeURIComponent(next)}`;

  const plans: Array<{
    key: string;
    name: MessageKey;
    desc: MessageKey;
    price: string;
    unit: MessageKey;
    cta: MessageKey;
    href: string;
    highlight?: boolean;
    features: MessageKey[];
  }> = [
    {
      key: "standard",
      name: "landing.planStandardName",
      desc: "landing.planStandardDesc",
      price: formatMoney(SHIPPING_PRICES_CENTS.standard, locale),
      unit: "landing.perLetter",
      cta: "landing.planCta",
      href: registerHref("/generator"),
      features: ["landing.featAi", "landing.featWindow", "landing.featPay"],
    },
    {
      key: "registered",
      name: "landing.planRegisteredName",
      desc: "landing.planRegisteredDesc",
      price: formatMoney(SHIPPING_PRICES_CENTS.registered, locale),
      unit: "landing.perLetter",
      cta: "landing.planRegisteredCta",
      href: registerHref("/generator?shipping=registered"),
      features: ["landing.featAi", "landing.featRegistered", "landing.featTrack"],
    },
    {
      key: "pro",
      name: "landing.planProName",
      desc: "landing.planProDesc",
      price: formatMoney(PRO_PRICE_CENTS, locale),
      unit: "landing.perMonth",
      cta: "landing.planProCta",
      href: registerHref("/checkout#pro"),
      highlight: true,
      features: ["landing.featPro", "landing.featPriority", "landing.featAddress"],
    },
  ];

  return (
    <>
      <PostHero startUrl={registerHref("/generator")} />
      <AgendaExample />

      {/* ── Forms: photo in, filled form out ───────────────── */}
      <section className="wrap pb-16 sm:pb-24">
        <div className="cb-card cb-card-glow grid items-center gap-10 p-6 sm:p-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <div className="showcase-frame !rounded-[1.6rem] !p-2.5">
              <div className="overflow-hidden rounded-[1.15rem] border border-white/80">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/sample-mieterselbstauskunft.png"
                  alt="Synthetisches Demoformular Mieterselbstauskunft, kein offizielles Formular"
                  className="aspect-[3/2] w-full object-cover object-top"
                />
              </div>
            </div>
          </div>
          <div className="lg:col-span-6">
            <span className="eyebrow">{t("landing.formEyebrow")}</span>
            <h2 className="mt-4 text-balance text-[clamp(1.65rem,2.9vw,2.35rem)] font-semibold leading-[1.16] tracking-[-0.03em] text-ink">
              {t("landing.formTitle")}
            </h2>
            <p className="mt-4 text-pretty text-[15px] leading-[1.65] text-mute sm:text-base">
              {t("landing.formText")}
            </p>
            <ul className="mt-6 space-y-3 text-sm font-medium text-ink-2">
              {(["landing.formPoint1", "landing.formPoint2", "landing.formPoint3"] as const).map((key) => (
                <li key={key} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-mint text-mint-deep">
                    <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                  </span>
                  {t(key)}
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <Link
                href={registerHref("/generator?mode=form")}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-graphite px-5.5 text-sm font-semibold text-white shadow-[0_10px_22px_-12px_#16151a99] transition hover:-translate-y-px hover:bg-[#2b2a32]"
              >
                {t("landing.formCta")}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/gratis"
                className="mt-3 inline-flex h-11 items-center gap-2 rounded-full border border-line-strong bg-white px-5.5 text-sm font-semibold text-ink transition hover:border-ink"
              >
                {t("landing.formFreeCta")}
              </Link>
              <p className="mt-2 text-xs text-mute">{t("landing.formFreeNote")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Editorial all-in-one toolkit showcase ─────────── */}
      <section className="wrap pb-16 sm:pb-24">
        <div className="cb-card cb-card-glow grid items-center gap-10 p-6 sm:p-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <Image src="/images/crossborder-desk.webp" alt={t("landing.desk")} width={1180} height={780} unoptimized className="aspect-[3/2] w-full rounded-[1.15rem] object-cover" />
          </div>
          <div className="lg:col-span-6">
            <span className="eyebrow">{t("landing.toolkitEyebrow")}</span>
            <h2 className="mt-4 text-balance text-[clamp(1.65rem,2.9vw,2.35rem)] font-semibold leading-[1.16] tracking-[-0.03em] text-ink">
              {t("landing.toolkitTitle")}
            </h2>
            <p className="mt-4 text-pretty text-[15px] leading-[1.65] text-mute sm:text-base">
              {t("landing.toolkitText")}
            </p>
            <ul className="mt-6 space-y-3 text-sm font-medium text-ink-2">
              {(["landing.toolkitPoint1", "landing.toolkitPoint2", "landing.toolkitPoint3"] as const).map((key) => (
                <li key={key} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-mint text-mint-deep">
                    <Check className="h-3 w-3 stroke-[2.6]" aria-hidden="true" />
                  </span>
                  {t(key)}
                </li>
              ))}
            </ul>
            <div className="mt-8"><DemoAction extended /></div>
          </div>
        </div>
      </section>

      {/* ── Audience (dark graphite panel) ─────────────────── */}
      <section id="voor-wie" className="wrap pb-16 sm:pb-24">
        <div className="panel-dark relative overflow-hidden rounded-[2rem] px-6 py-14 shadow-[0_36px_80px_-44px_#16151a99] sm:px-12 sm:py-16">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#6f42ec]/28 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5">
              <FlagPair size="sm" />
            </span>
            <h2 className="mt-3 text-balance text-[clamp(1.75rem,3.3vw,2.6rem)] font-semibold leading-[1.15] tracking-[-0.03em] text-white">
              {t("landing.audienceTitle")}
            </h2>
          </div>

          <div className="relative mt-11 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {audiences.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-[1.3rem] border border-white/10 bg-white/[0.04] p-6 transition duration-200 hover:border-white/20 hover:bg-white/[0.07]"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#6f42ec]/20 text-[#c4b5fd] ring-1 ring-[#9067f9]/30">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-base font-semibold tracking-[-0.015em] text-white">{t(item.title)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/65">{t(item.text)}</p>
                </div>
              );
            })}
          </div>
        </div>
          <div className="relative mt-10 flex justify-center">
            <Link
              href={registerHref("/generator")}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[15px] font-semibold text-ink shadow-[0_14px_32px_-16px_#00000099] transition hover:-translate-y-px hover:bg-paper"
            >
              {t("landing.ctaPrimary")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
      </section>

      {/* ── Pricing ────────────────────────────────────────── */}
      <section id="prijzen" className="wrap pb-20 sm:pb-28">
        <div className="mx-auto max-w-2xl text-center">
          <span className="eyebrow">{t("landing.pricingEyebrow")}</span>
          <h2 className="mt-4 text-balance text-[clamp(1.85rem,3.5vw,2.75rem)] font-semibold leading-[1.15] tracking-[-0.03em] text-ink">
            {t("landing.pricingTitle")}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-mute">{t("landing.pricingSubtitle")}</p>
        </div>

        <div className="mt-13 grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.key}
              className={`relative flex flex-col p-8 transition ${
                plan.highlight ? "store-pcard-popular" : "cb-card cb-card-hover !rounded-[1.5rem]"
              }`}
            >
              {plan.highlight ? (
                <span className="absolute -top-3.5 left-8 rounded-full bg-linear-to-r from-[#db2777] via-accent to-[#7c3aed] px-3.5 py-1 text-xs font-bold text-white shadow-[0_10px_22px_-10px_#6f42ecaa]">
                  {t("landing.popular")}
                </span>
              ) : null}

              <h3 className="text-[1.15rem] font-semibold tracking-[-0.015em] text-ink">{t(plan.name)}</h3>
              <p className="mt-2 min-h-[3.25rem] text-sm leading-relaxed text-mute">{t(plan.desc)}</p>

              <p className="mt-6 flex items-baseline gap-2">
                <span className="tabular-nums text-[2.5rem] font-semibold leading-none tracking-[-0.035em] text-ink">
                  {plan.price}
                </span>
                <span className="text-sm text-mute">{t(plan.unit)}</span>
              </p>
              <p className="mt-2 text-xs font-medium text-faint">{t("landing.vat")}</p>

              <ul className="mt-7 space-y-3 border-t border-line pt-6 text-sm text-ink-2">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                        plan.highlight ? "bg-[#f5f3ff] text-accent" : "bg-mint text-mint-deep"
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                    </span>
                    {t(feature)}
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-8">
                <Link
                  href={plan.href}
                  className={`inline-flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold transition ${
                    plan.highlight
                      ? "bg-graphite text-white shadow-[0_12px_26px_-14px_#16151a99] hover:-translate-y-px hover:bg-[#2b2a32]"
                      : "border border-line-strong bg-white text-ink hover:border-ink"
                  }`}
                >
                  {t(plan.cta)}
                </Link>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-2.5 text-xs font-medium text-mute">
          <span className="chip">
            <CreditCard className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            iDEAL · PayPal · SEPA · Creditcard
          </span>
          <span className="chip">
            <ShieldCheck className="h-3.5 w-3.5 text-mint-deep" aria-hidden="true" />
            Stripe Checkout
          </span>
          <span className="chip">
            <Zap className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            {t("landing.fastPrint")}
          </span>
        </div>
      </section>

      {/* ── Final CTA ──────────────────────────────────────── */}
      <section className="wrap pb-20 sm:pb-24">
        <div className="panel-dark relative overflow-hidden rounded-[2rem] px-8 py-16 text-center shadow-[0_36px_80px_-44px_#16151a99] sm:px-16">
          <div
            className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#6f42ec]/35 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#db2777]/20 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex justify-center">
            <BrandMark inverted />
          </div>
          <h2 className="relative mx-auto mt-6 max-w-2xl text-balance text-[clamp(1.8rem,3.4vw,2.65rem)] font-semibold leading-[1.14] tracking-[-0.03em] text-white">
            {t("landing.ctaTitle")}
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-base leading-relaxed text-white/70">
            {t("landing.ctaText")}
          </p>
          <Link
            href={registerHref("/generator")}
            className="relative mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[15px] font-semibold text-ink shadow-[0_14px_32px_-16px_#00000099] transition hover:-translate-y-px hover:bg-paper"
          >
            {t("landing.ctaPrimary")}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
