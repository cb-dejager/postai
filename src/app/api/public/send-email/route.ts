import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseBody } from "@/lib/api";
import { decodePdf, sendPdfEmail } from "@/lib/email";
import {
  guestKey,
  peekRateLimit,
  rateLimit,
  rateLimitedResponse,
  resetRateLimit,
} from "@/lib/rate-limit";
import { FREE_EMAILS_PER_GUEST } from "@/lib/pricing";
import { ProviderNotConfiguredError } from "@/lib/provider-errors";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Burst limit per visitor (IP + coarse UA), consumed on every attempt. */
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;
/** One free trial e-mail per visitor per day — consumed only by successful sends. */
const QUOTA_WINDOW_MS = 24 * 60 * 60 * 1000;
/**
 * Process-wide safety net: bounds total guest e-mails even if the per-visitor
 * key is defeated (the IP component can be influenced when a proxy appends
 * instead of overwriting X-Forwarded-For). Counted on successful sends only,
 * so invalid spam cannot starve legitimate visitors.
 */
const GLOBAL_WINDOW_MS = 60 * 60 * 1000;
const MAX_GLOBAL_PER_WINDOW = 60;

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

function guestQuotaExceeded(): NextResponse {
  return NextResponse.json(
    {
      error: "guest_email_quota_exceeded",
      quotaExceeded: true,
      freeEmailsMax: FREE_EMAILS_PER_GUEST,
    },
    { status: 402, headers: { "Cache-Control": "no-store" } },
  );
}

/** POST /api/public/send-email — free e-mail of the print PDF without an account. */
export async function POST(req: Request) {
  const fingerprint = guestKey(req);
  const burstKey = `public-email:${fingerprint}`;
  const quotaKey = `public-email-quota:${fingerprint}`;
  const globalKey = "public-email-global";

  const limit = rateLimit(burstKey, MAX_PER_WINDOW, WINDOW_MS);
  if (!limit.allowed) return rateLimitedResponse(limit);

  const parsed = await parseBody(req, schema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const pdf = decodePdf(data.pdfBase64);
  if (!pdf) return apiError("invalid_input", 422);

  // Fast-fail on exhausted budgets before any provider work.
  if (!peekRateLimit(quotaKey, FREE_EMAILS_PER_GUEST, QUOTA_WINDOW_MS).allowed)
    return guestQuotaExceeded();
  if (!peekRateLimit(globalKey, MAX_GLOBAL_PER_WINDOW, GLOBAL_WINDOW_MS).allowed)
    return rateLimitedResponse({ allowed: false, remaining: 0, retryAfterSeconds: 60 });

  // Reserve the budgets; a failed delivery refunds the visitor quota (the
  // global safety counter keeps the stamp because the attempt happened).
  const quota = rateLimit(quotaKey, FREE_EMAILS_PER_GUEST, QUOTA_WINDOW_MS);
  if (!quota.allowed) return guestQuotaExceeded();
  const global = rateLimit(globalKey, MAX_GLOBAL_PER_WINDOW, GLOBAL_WINDOW_MS);
  if (!global.allowed) {
    resetRateLimit(quotaKey);
    return rateLimitedResponse(global);
  }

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
      { ok: true, demo, remainingGuestEmails: Math.max(0, FREE_EMAILS_PER_GUEST - 1) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    resetRateLimit(quotaKey);
    if (error instanceof ProviderNotConfiguredError)
      return apiError("provider_not_configured", 503);
    console.error(
      "[public/send-email] delivery failed",
      error instanceof Error ? error.message : "unknown",
    );
    return apiError("email_failed", 502);
  }
}
