"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LOCALE_COOKIE, translate, type Locale, type MessageKey, type Vars } from "@/i18n/messages";

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, vars?: Vars) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const router = useRouter();

  const setLocale = useCallback(
    (next: Locale) => {
      const attrs =
        window.location.protocol === "https:"
          ? "path=/; max-age=31536000; samesite=none; secure; partitioned"
          : "path=/; max-age=31536000; samesite=lax";
      document.documentElement.lang = next;
      setLocaleState(next);
      // In storage-restricted previews the client language is still fully usable.
      try {
        document.cookie = `${LOCALE_COOKIE}=${next}; ${attrs}`;
        if (document.cookie.split(/;\s*/).includes(`${LOCALE_COOKIE}=${next}`)) router.refresh();
      } catch { /* Keep the user's choice in the root provider for the current document. */ }
    },
    [router],
  );

  const t = useCallback((key: MessageKey, vars?: Vars) => translate(locale, key, vars), [locale]);

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside <I18nProvider>");
  return context;
}
