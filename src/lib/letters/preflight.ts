import type { LetterContent } from "@/lib/types";

const PLACEHOLDER_RE = /\[[^\]\r\n]{1,100}\]/g;

/** Finds visible template markers that must be replaced before external delivery. */
export function unfilledPlaceholders(values: Array<string | null | undefined>): string[] {
  const found = new Set<string>();
  for (const value of values) {
    if (!value) continue;
    for (const match of value.matchAll(PLACEHOLDER_RE)) found.add(match[0]);
  }
  return [...found];
}

/** Required for postal fulfillment, not personal drafts, previews or PDF-only downloads. */
export function fulfillmentIssue(letter: Pick<LetterContent, "recipientName" | "recipientLine1" | "recipientLine2" | "subject" | "body">) {
  if (!letter.body.trim()) return "letter_empty";
  const address = [letter.recipientName, letter.recipientLine1, letter.recipientLine2];
  if (address.some((part) => !part.trim()) || unfilledPlaceholders(address).length > 0) return "recipient_missing";
  if (letter.body.includes("[Vul hier je antwoord in.]") || letter.body.includes("[Ergänzen Sie hier Ihre Antwort.]")) return "unfinished_reply";
  if (unfilledPlaceholders([letter.subject, letter.body]).length > 0) return "unfinished_template";
  return null;
}
