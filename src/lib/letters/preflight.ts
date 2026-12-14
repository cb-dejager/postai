import type { LetterContent } from "@/lib/types";

/** Required for postal fulfillment, not personal drafts, previews or PDF-only downloads. */
export function fulfillmentIssue(letter: Pick<LetterContent, "recipientName" | "recipientLine1" | "recipientLine2" | "body">) {
  if (!letter.body.trim()) return "letter_empty";
  const address = [letter.recipientName, letter.recipientLine1, letter.recipientLine2];
  if (address.some((part) => !part.trim() || /\[[^\]]+\]/.test(part))) return "recipient_missing";
  if (letter.body.includes("[Vul hier je antwoord in.]") || letter.body.includes("[Ergänzen Sie hier Ihre Antwort.]")) return "unfinished_reply";
  return null;
}
