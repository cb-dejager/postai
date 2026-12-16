import nodemailer from "nodemailer";
import { getResolvedSettings } from "@/lib/system-settings";
import {
  isProduction,
  ProviderNotConfiguredError,
} from "@/lib/provider-errors";
import { isProviderRecentlyVerified } from "@/lib/system-settings";
import { brandEmailHtml } from "@/lib/email-brand";

/**
 * Server-only SMTP helper for email delivery of a generated print PDF.
 * Never logs recipient addresses together with document contents.
 * Resolves credentials from database settings before falling back to process.env.
 */

export const MAX_PDF_BYTES = 8 * 1024 * 1024;

export async function isSmtpConfigured(): Promise<boolean> {
  const s = await getResolvedSettings();
  return Boolean(s.smtpHost && s.mailFrom);
}

/** Validates a base64 PDF payload and returns the bytes. */
export function decodePdf(base64: string): Buffer | null {
  let pdf: Buffer;
  try {
    pdf = Buffer.from(base64, "base64");
  } catch {
    return null;
  }
  if (pdf.length === 0 || pdf.length > MAX_PDF_BYTES) return null;
  if (pdf.subarray(0, 5).toString() !== "%PDF-") return null;
  return pdf;
}

export interface SendPdfInput {
  to: string;
  subject: string;
  text: string;
  pdf: Buffer;
  filename: string;
  senderName?: string;
  locale?: "nl" | "de";
}

/**
 * Delivers the PDF via SMTP. Without SMTP configuration (local development,
 * preview, demo) it returns { demo: true } so the product stays fully usable
 * and testable — the free tool simply never pretends to have delivered mail.
 */
export async function sendPdfEmail(
  input: SendPdfInput,
): Promise<{ demo: boolean }> {
  const s = await getResolvedSettings();

  if (!s.smtpHost || !s.mailFrom) {
    if (isProduction()) throw new ProviderNotConfiguredError("smtp");
    console.info(
      `[email] demo mode (no SMTP configured): ${input.pdf.length} bytes, not delivered`,
    );
    return { demo: true };
  }

  if (isProduction() && !isProviderRecentlyVerified(s.smtpVerifiedAt))
    throw new ProviderNotConfiguredError("smtp");

  const transporter = nodemailer.createTransport({
    host: s.smtpHost,
    port: s.smtpPort,
    secure: s.smtpSecure,
    auth:
      s.smtpUser && s.smtpPass
        ? { user: s.smtpUser, pass: s.smtpPass }
        : undefined,
  });

  const locale = input.locale === "de" ? "de" : "nl";
  const senderName = input.senderName?.replace(/[\r\n\p{Cc}]+/gu, " ").trim();
  // The salutation greets by first name — the same name the dashboard uses.
  const senderFirst = senderName?.split(/\s+/).filter(Boolean)[0] ?? "";
  const signoff = senderFirst
    ? locale === "de"
      ? `Mit freundlichen Grüßen\n${senderFirst}`
      : `Met vriendelijke groet,\n${senderFirst}`
    : "";
  const serviceNote = locale === "de" ? "Automatisch mit PostAI versendet." : "Automatisch verzonden via PostAI.";
  const text = [input.text.trim(), signoff, `—\n${serviceNote}`].filter(Boolean).join("\n\n");

  const html = brandEmailHtml({
    title: input.subject,
    paragraphs: [...input.text.trim().split(/\n{2,}/), signoff].filter(Boolean),
    note: serviceNote,
  });

  await transporter.sendMail({
    from: s.mailFrom,
    to: input.to,
    subject: input.subject,
    text,
    html,
    attachments: [
      {
        filename: input.filename,
        content: input.pdf,
        contentType: "application/pdf",
      },
    ],
  });

  return { demo: false };
}
