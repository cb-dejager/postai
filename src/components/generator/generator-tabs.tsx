"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, FileText, Mail } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { LetterGenerator } from "./letter-generator";
import { FormFiller } from "./form-filler";

export function GeneratorTabs({
  initialContactId,
  initialProfileId,
}: {
  initialContactId?: string;
  initialProfileId?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("mode");
  const mode = requested === "form" ? "form" : "letter";
  // A chosen mode or preselected contact/profile means the visitor already knows
  // what they want — only a bare /generator opens the full-screen welcome step.
  const hasContext = Boolean(params.get("contact") || params.get("profileId") || params.get("shipping"));
  const showWelcome = !hasContext && requested !== "form" && requested !== "letter";

  function setMode(next: "letter" | "form") {
    const nextParams = new URLSearchParams(params.toString());
    // Always write the chosen mode explicitly: a bare /generator is the welcome
    // step, so removing the param would just return to it.
    nextParams.set("mode", next);
    router.replace(`/generator?${nextParams.toString()}`);
  }

  if (showWelcome) {
    const choices = [
      { key: "letter" as const, icon: Mail, title: t("gen.welcomeLetter"), desc: t("gen.welcomeLetterDesc") },
      { key: "form" as const, icon: FileText, title: t("gen.welcomeForm"), desc: t("gen.welcomeFormDesc") },
    ];
    return (
      <div className="-mx-4 flex min-h-[calc(100dvh-8rem)] flex-col items-center justify-center px-4 py-12 text-center sm:mx-0">
        <p className="eyebrow">{t("gen.welcomeKicker")}</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-[2.5rem] sm:leading-tight">
          {t("gen.welcomeTitle")}
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">{t("gen.welcomeSub")}</p>
        <div className="mt-9 grid w-full max-w-3xl gap-4 sm:grid-cols-2">
          {choices.map((choice) => {
            const Icon = choice.icon;
            return (
              <button
                key={choice.key}
                type="button"
                onClick={() => setMode(choice.key)}
                className="group flex flex-col items-start gap-3 rounded-[1.5rem] border border-line bg-white p-6 text-left shadow-[0_18px_44px_-34px_#16151a55] transition duration-200 hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-[0_24px_54px_-30px_#6f42ec59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#f5f3ff] text-accent-deep transition group-hover:bg-accent group-hover:text-white">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="flex w-full items-center gap-2 text-lg font-semibold text-ink">
                  {choice.title}
                  <ArrowRight
                    className="ml-auto h-5 w-5 text-mute transition group-hover:translate-x-1 group-hover:text-accent"
                    aria-hidden="true"
                  />
                </span>
                <span className="text-sm leading-relaxed text-slate-600">{choice.desc}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label={t("nav.generator")} className="inline-flex rounded-full border border-line bg-white p-1 text-sm font-semibold shadow-sm">
        {(
          [
            { key: "letter", label: t("form.tabLetter"), icon: Mail },
            { key: "form", label: t("form.tabForm"), icon: FileText },
          ] as const
        ).map((tab) => {
          const active = mode === tab.key;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(tab.key)}
              className={`inline-flex h-10 items-center gap-2 rounded-full px-4 transition sm:px-5 ${
                active ? "bg-graphite text-white shadow-sm" : "text-slate-600 hover:text-slate-950"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>
      {mode === "form" ? (
        <FormFiller initialContactId={initialContactId} initialProfileId={initialProfileId} />
      ) : (
        <LetterGenerator initialContactId={initialContactId} initialProfileId={initialProfileId} />
      )}
    </div>
  );
}
