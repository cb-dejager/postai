import type { Locale } from "@/i18n/messages";

const LOCALE_TAGS: Record<Locale, string> = { nl: "nl-NL", de: "de-DE" };

/** Short, locale-aware date (e.g. "12 jun 2026" / "12. Juni 2026"). */
export function formatDate(value: string | Date | null | undefined, locale: Locale): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

/** Date + time for tables. */
export function formatDateTime(value: string | Date | null | undefined, locale: Locale): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

/** Letter date as printed on DIN 5008 letters: dd.mm.yyyy (universal for NL and DE). */
export function formatLetterDate(date: Date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${date.getFullYear()}`;
}

/** Relative "x min/uur/dagen geleden" style labels are avoided on purpose: absolute dates are clearer for legal mail. */
export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "brief"
  );
}
