import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseBody } from "@/lib/api";
import { decodePdf, sendPdfEmail } from "@/lib/email";
import { guestKey, rateLimit } from "@/lib/rate-limit";
import { ProviderNotConfiguredError } from "@/lib/provider-errors";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;

const schema = z.object({
  to: z.string().trim().email().max(255),
  subject: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(2000),
  pdfBase64: z.string().min(100).max(15_000_000),
  filename: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[A-Za-z0-9._-]+$/),
  senderName: z.string().trim().max(160).optional(),
  locale: z.enum(["nl", "de"]).optional(),
});

/** POST /api/public/send-email — free email of the print PDF without an account. */
export async function POST(req: Request) {
  const limit = rateLimit(
    `public-email:${guestKey(req)}`,
    MAX_PER_WINDOW,
    WINDOW_MS,
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "rate_limited", retryAfterSeconds: limit.retryAfterSeconds },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  const parsed = await parseBody(req, schema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const pdf = decodePdf(data.pdfBase64);
  if (!pdf) return apiError("invalid_input", 422);

  try {
    const { demo } = await sendPdfEmail({
      to: data.to,
      subject: data.subject,
      text: data.text,
      pdf,
      filename: data.filename,
      senderName: data.senderName,
      locale: data.locale,
    });
    return NextResponse.json(
      { ok: true, demo },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof ProviderNotConfiguredError)
      return apiError("provider_not_configured", 503);
    console.error(
      "[public/send-email] delivery failed",
      error instanceof Error ? error.message : "unknown",
    );
    return apiError("email_failed", 502);
  }
}
