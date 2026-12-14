import { cookies } from "next/headers";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  translate,
  type Locale,
  type MessageKey,
  type Vars,
} from "@/i18n/messages";

/** Reads the active locale from the cookie (Server Components, layouts, route handlers). */
export async function getServerLocale(): Promise<Locale> {
  const jar = await cookies();
  const value = jar.get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export async function getServerT(): Promise<{
  locale: Locale;
  t: (key: MessageKey, vars?: Vars) => string;
}> {
  const locale = await getServerLocale();
  return { locale, t: (key, vars) => translate(locale, key, vars) };
}
