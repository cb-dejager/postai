import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { MarketingShell } from "@/components/layout/marketing-shell";
import { GuestFormTool } from "@/components/forms/guest-form-tool";
import { getCurrentUser } from "@/lib/auth/session";
import { getServerT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getServerT();
  const de = locale === "de";
  return {
    title: de
      ? "Gratis Formular ausfüllen – Foto hochladen, KI füllt aus | PostAI"
      : "Gratis formulier invullen – foto uploaden, AI vult in | PostAI",
    description: de
      ? "Laden Sie ein Foto eines Papierformulars hoch. Die KI trägt Ihre Daten ein, Sie laden die PDF herunter oder senden sie kostenlos per E-Mail. Ohne Konto."
      : "Upload een foto van een papieren formulier. De AI vult je gegevens in, je downloadt de PDF of mailt hem gratis. Zonder account.",
    alternates: { canonical: "/gratis" },
  };
}

const BENEFITS = ["guest.benefit1", "guest.benefit2", "guest.benefit3"] as const;

export default async function FreeToolPage() {
  const user = await getCurrentUser();
  const { t } = await getServerT();

  return (
    <MarketingShell isLoggedIn={Boolean(user)}>
      <section className="wrap py-10 sm:py-14">
        <div className="mx-auto max-w-3xl text-center">
          <span className="eyebrow justify-center">{t("guest.eyebrow")}</span>
          <h1 className="mt-4 text-balance text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-ink">
            {t("guest.title")}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-pretty text-base leading-relaxed text-mute">
            {t("guest.subtitle")}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span className="chip">
              <Sparkles className="size-3.5 text-accent" aria-hidden />
              {t("guest.pill1")}
            </span>
            <span className="chip">
              <Mail className="size-3.5 text-mint-deep" aria-hidden />
              {t("guest.pill2")}
            </span>
            <span className="chip">
              <ShieldCheck className="size-3.5 text-accent" aria-hidden />
              {t("guest.pill3")}
            </span>
          </div>
        </div>

        <div className="mt-10">
          <GuestFormTool />
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-3">
          {BENEFITS.map((key) => (
            <div key={key} className="cb-card p-5">
              <span className="grid size-9 place-items-center rounded-xl bg-mint text-mint-deep">
                <Check className="size-4" aria-hidden />
              </span>
              <p className="mt-3 text-sm font-semibold text-ink">{t(key)}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-[1.5rem] border border-line bg-white p-6 text-center sm:flex-row sm:text-left">
          <p className="max-w-xl text-sm leading-relaxed text-ink-2">{t("guest.accountCta")}</p>
          <Link
            href={user ? "/generator?mode=form" : "/login?mode=register&next=%2Fgenerator%3Fmode%3Dform"}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-graphite px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_#16151a99] transition hover:-translate-y-px hover:bg-[#2b2a32]"
          >
            {t("guest.accountCtaButton")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </MarketingShell>
  );
}
