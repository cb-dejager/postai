"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FileText, Mail } from "lucide-react";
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
  const mode = params.get("mode") === "form" ? "form" : "letter";

  function setMode(next: "letter" | "form") {
    const nextParams = new URLSearchParams(params.toString());
    if (next === "form") nextParams.set("mode", "form");
    else nextParams.delete("mode");
    const query = nextParams.toString();
    router.replace(`/generator${query ? `?${query}` : ""}`);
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
