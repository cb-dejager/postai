"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  Check,
  FileText,
  CircleCheck,
  LayoutDashboard,
  LoaderCircle,
  Play,
  Send,
  Sparkles,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { usePublicSession } from "@/components/layout/marketing-shell";
import { DinA4PreviewModal } from "@/components/letters/din-a4-preview";
import { useSignIn } from "@/hooks/use-sign-in";
import { formatMoney, SHIPPING_PRICES_CENTS } from "@/lib/pricing";
import { formatLetterDate } from "@/lib/format";
import { profileToSender, SAMPLE_PROFILE } from "@/lib/profile/repository";
import styles from "./post-hero.module.css";

const steps = [
  [Camera, "landing.step1", "landing.short1"],
  [FileText, "landing.step2", "landing.short2"],
  [Send, "landing.step3", "landing.short3"],
] as const;

export function DemoAction({ extended = false }: { extended?: boolean }) {
  const { t } = useI18n();
  const signedIn = usePublicSession();
  const { signIn, pending, error } = useSignIn("/dashboard");
  const className = extended ? styles.primary : styles.secondary;
  if (signedIn)
    return (
      <Link className={className} href="/dashboard">
        <LayoutDashboard size={17} aria-hidden />
        {t("nav.toDashboard")}
      </Link>
    );
  if (process.env.NODE_ENV === "production") return null;
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => signIn("demo")}
        disabled={!!pending}
        aria-busy={!!pending}
      >
        {pending ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
        ) : (
          !extended && (
            <Play fill="currentColor" className="size-[15px]" aria-hidden />
          )
        )}
        {t(extended ? "landing.toolkitCta" : "auth.demoButton")}
        {extended && <ArrowRight className="size-4" aria-hidden />}
      </button>
      {error && (
        <p role="alert" className="w-full text-sm text-rose-800">
          {t(error)}{" "}
          <Link className="font-semibold underline" href="/login">
            {t("nav.login")}
          </Link>
        </p>
      )}
    </>
  );
}

/** Public example uses only fictional data, never a saved customer profile or a paid AI call. */
export function PostHero({ startUrl }: { startUrl: string }) {
  const { t, locale } = useI18n();
  const [preview, showPreview] = useState(false);
  const heading = t("landing.heroTitle");
  const last = heading.lastIndexOf(" ");
  const nl = locale === "nl";
  const previewLetter = preview
    ? {
        sender: profileToSender(SAMPLE_PROFILE),
        content: {
          recipientName: t("landing.previewTo"),
          recipientLine1: nl ? "Postbus 2523" : "Lothringerstraße 44",
          recipientLine2: nl ? "6401 GB Heerlen" : "52070 Aachen",
          reference: "2025-0421",
          subject: t("landing.previewSubject"),
          body: t("landing.previewBody"),
          summary: "",
        },
        date: formatLetterDate(),
      }
    : null;

  return (
    <>
      <section className={styles.hero} aria-labelledby="post-title">
        <div className={`wrap ${styles.layout}`}>
          <div className={styles.copy}>
            <div className={styles.eyebrow}>
              <Sparkles className="size-[17px]" strokeWidth={2.2} aria-hidden />
              {t("landing.intro")}
            </div>
            <h1 id="post-title" lang={locale} className={styles.title}>
              {heading.slice(0, last)}{" "}
              <span className="heading-accent">{heading.slice(last + 1)}</span>
            </h1>
            <p className={styles.subheading}>
              {t("landing.heroSubtitle")}{" "}
              <span>{t("landing.mailOptions")}</span>
            </p>
            <div className={styles.actions}>
              <Link href={startUrl} className={styles.primary}>
                {t("landing.ctaPrimary")}
                <ArrowRight size={18} aria-hidden />
              </Link>
              <DemoAction />
            </div>
            <div className={styles.benefits}>
              <span>
                <CircleCheck aria-hidden />
                {t("landing.perMail", {
                  price: formatMoney(SHIPPING_PRICES_CENTS.standard, locale),
                })}
              </span>
              <span>
                <CircleCheck aria-hidden />
                {t("landing.noSubscription")}
              </span>
              <span>
                <CircleCheck aria-hidden />
                {t("landing.freeToTry")}
              </span>
            </div>
          </div>
          <button
            className={styles.envelope}
            type="button"
            onClick={() => showPreview(true)}
            aria-label={t("landing.preview")}
            aria-haspopup="dialog"
          >
            <Image
              src="/images/postai-envelope.webp"
              alt=""
              draggable={false}
              className={styles.image}
              width={1520}
              height={1320}
              loading="eager"
              fetchPriority="high"
              unoptimized
            />
            <span className={styles.analysis}>
              <span className={styles.spark}>
                <Sparkles size={20} aria-hidden />
              </span>
              {t("landing.readByAi")}
            </span>
            <span className={styles.sent}>
              <span className={styles.check}>
                <Check size={21} strokeWidth={2.7} aria-hidden />
              </span>
              <span className={styles.sentText}>
                {t("landing.readyToMail")}
                <span>
                  {t("landing.preview")}
                  <ArrowUpRight size={13} aria-hidden />
                </span>
              </span>
            </span>
          </button>
        </div>
      </section>
      <section
        id="hoe-het-werkt"
        className={`wrap ${styles.steps}`}
        aria-labelledby="post-steps"
      >
        <h2 className="sr-only" id="post-steps">
          {t("landing.stepsTitle")}
        </h2>
        <ol>
          {steps.map(([Icon, title, text], i) => (
            <li key={title} className="cb-card cb-card-hover">
              <span className="mb-3 grid size-16 place-items-center rounded-2xl bg-brand-50 text-accent ring-1 ring-accent/10 sm:size-[72px]">
                <Icon className="size-8" strokeWidth={1.7} aria-hidden="true" />
              </span>
              <p className={styles.stepLabel}>
                {t("landing.stepNumber", { step: `0${i + 1}` })}
              </p>
              <h3>{t(title)}</h3>
              <p className={styles.stepText}>{t(text)}</p>
            </li>
          ))}
        </ol>
      </section>
      <DinA4PreviewModal
        open={preview}
        letter={previewLetter}
        onClose={() => showPreview(false)}
        title={t("landing.previewLabel")}
        fileName={`postai-${locale}.pdf`}
      />
    </>
  );
}
