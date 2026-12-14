"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleCheck,
  LayoutDashboard,
  LoaderCircle,
  Play,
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
  ["camera", "landing.step1", "landing.short1"],
  ["document", "landing.step2", "landing.short2"],
  ["mail", "landing.step3", "landing.short3"],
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
            </div>
          </div>
          <button
            className={styles.envelope}
            type="button"
            onClick={() => showPreview(true)}
            aria-label={t("landing.preview")}
            aria-haspopup="dialog"
          >
            <svg
              className={styles.trail}
              viewBox="0 0 680 560"
              fill="none"
              aria-hidden
            >
              <path
                d="M112 453C-13 484 -24 297 126 300C244 303 494 351 562 234C597 174 561 125 535 145C493 176 556 210 595 165C617 140 623 103 621 74"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeDasharray="5 7"
                strokeLinecap="round"
              />
              <circle cx="112" cy="453" r="3.5" fill="currentColor" />
            </svg>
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
          {steps.map(([image, title, text], i) => (
            <li key={image} className="cb-card cb-card-hover">
              <Image
                src={`/images/step-${image}.webp`}
                width={320}
                height={320}
                alt=""
                unoptimized
              />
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
