"use client";

import { LOCALES } from "@/i18n/messages";
import { useI18n } from "@/i18n/provider";
import { CountryFlag } from "@/components/ui/flags";

/** Compact CollaBrains-style flag pill switcher (NL / DE) persisted via cookie. */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t("lang.label")}
      className={`inline-flex items-center gap-0.5 rounded-full border border-line bg-canvas p-0.5 ${className}`}
    >
      {LOCALES.map((code) => {
        const active = locale === code;
        const label = t(code === "nl" ? "lang.nl" : "lang.de");
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLocale(code)}
            aria-pressed={active}
            aria-label={label}
            title={label}
            className={`inline-flex h-7 w-9 cursor-pointer items-center justify-center rounded-full transition ${
              active
                ? "bg-white shadow-[0_1px_4px_#16151a1f] ring-1 ring-line-strong"
                : "opacity-65 hover:bg-white/60 hover:opacity-100"
            }`}
          >
            <CountryFlag country={code} size="md" />
          </button>
        );
      })}
    </div>
  );
}
