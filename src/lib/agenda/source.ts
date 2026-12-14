import { validDay } from "./dates";
import type { DeadlineHint } from "./types";

const months: Record<string, number> = {
  januari: 1, januar: 1, jan: 1, februari: 2, februar: 2, feb: 2,
  maart: 3, mrt: 3, märz: 3, maerz: 3, mär: 3, mrz: 3,
  april: 4, apr: 4, mei: 5, mai: 5, juni: 6, jun: 6, juli: 7, jul: 7,
  augustus: 8, august: 8, aug: 8, september: 9, sept: 9, sep: 9,
  oktober: 10, okt: 10, november: 11, nov: 11, december: 12, dezember: 12, dec: 12, dez: 12,
};

/**
 * Derive the date locally from a very short, quoted deadline clause, never from
 * the document date, summary or a guessed legal period. A strict whitelist keeps
 * other letter contents out of the optional suggestion. No year inference.
 */
export function readDeadlinePhrase(value: string | null | undefined, example = false): DeadlineHint | null {
  if (!value || value.length > 85) return null;
  const phrase = value.normalize("NFC").trim().replace(/\s+/g, " ").replace(/[.,;]$/, "");
  const match = phrase.toLowerCase().match(/^(v[oó]{2}r(?: de)?|uiterlijk(?: op)?|tot en met|niet later dan|(?:spätestens )?bis(?: spätestens)?(?: einschließlich)?(?: zum)?|vor(?: dem)?|fristende:|reageren voor:?) (.+)$/u);
  if (!match) return null;
  const [, prefix, literal] = match;
  let date = literal;
  if (!validDay(date)) {
    const numeric = literal.match(/^(\d{1,2})([.\-/])(\d{1,2})\2(\d{4})$/);
    const written = literal.match(/^(\d{1,2})\.? ([a-zä]+)\.? (\d{4})$/u);
    const parts = numeric ? [numeric[4], numeric[3], numeric[1]]
      : written && months[written[2]] ? [written[3], String(months[written[2]]), written[1]] : null;
    if (!parts) return null;
    date = parts.map((part) => part.padStart(2, "0")).join("-");
  }
  if (!validDay(date)) return null;
  return { date, phrase, exclusive: /^(?:v[oó]|reageren voor)/.test(prefix), example };
}
