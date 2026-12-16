import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { letters, users } from "@/db/schema";
import { apiError, parseBody } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { decodePdf, isSmtpConfigured, sendPdfEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { FREE_EMAILS_PER_ACCOUNT } from "@/lib/pricing";
import { unfilledPlaceholders } from "@/lib/letters/preflight";
import { sendEmailSchema, UUID_RE } from "@/lib/validation";
import {
  isProduction,
  ProviderNotConfiguredError,
} from "@/lib/provider-errors";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 20;

/**
 * POST /api/send-email – email delivery of the generated print PDF.
 * Body: { to, subject, text, pdfBase64, filename, letterId? }
 *
 * Enforces email allowance:
 * - Pro plan: unlimited emails
 * - Email credits: decrements user.emailCredits
 * - Free tier: 3 free emails per account, then returns 402 email_quota_exceeded
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const parsed = await parseBody(req, sendEmailSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  if (data.letterId) {
    if (!UUID_RE.test(data.letterId)) return apiError("invalid_id", 400);
    const [letter] = await db
      .select({
        id: letters.id,
        subject: letters.subject,
        recipientName: letters.recipientName,
        recipientLine1: letters.recipientLine1,
        recipientLine2: letters.recipientLine2,
        body: letters.body,
      })
      .from(letters)
      .where(and(eq(letters.id, data.letterId), eq(letters.userId, user.id)))
      .limit(1);
    if (!letter) return apiError("not_found", 404);
    if (unfilledPlaceholders([
      letter.subject,
      letter.recipientName,
      letter.recipientLine1,
      letter.recipientLine2,
      letter.body,
    ]).length) return apiError("unfinished_template", 422);
  }

  const pdf = decodePdf(data.pdfBase64);
  if (!pdf) return apiError("invalid_input", 422);

  if (!rateLimit(`email:${user.id}`, MAX_PER_WINDOW, WINDOW_MS).allowed) {
    return apiError("too_many_requests", 429);
  }

  const smtpActive = await isSmtpConfigured();
  if (isProduction() && user.email === "demo@postai.app")
    return apiError("demo_account_disabled", 403);
  if (isProduction() && !smtpActive)
    return apiError("provider_not_configured", 503);

  // Quota: Pro is unlimited, otherwise one email credit or one free email is
  // consumed. The deduction is a single conditional UPDATE so concurrent
  // requests can never push an account past its allowance.
  const isPro = user.plan === "pro";
  const hadCredits = (user.emailCredits ?? 0) > 0;
  const freeUsed = user.freeEmailsUsed ?? 0;

  if (!isPro) {
    const deducted = hadCredits
      ? await db
          .update(users)
          .set({ emailCredits: sql`GREATEST(0, ${users.emailCredits} - 1)` })
          .where(and(eq(users.id, user.id), sql`${users.emailCredits} > 0`))
          .returning({ emailCredits: users.emailCredits })
      : await db
          .update(users)
          .set({ freeEmailsUsed: sql`${users.freeEmailsUsed} + 1` })
          .where(and(
            eq(users.id, user.id),
            sql`${users.freeEmailsUsed} < ${FREE_EMAILS_PER_ACCOUNT}`,
          ))
          .returning({ freeEmailsUsed: users.freeEmailsUsed });

    if (deducted.length === 0) {
      // Either the account ran out concurrently or another request used the
      // last credit — report the quota instead of sending anyway.
      return NextResponse.json(
        {
          error: "email_quota_exceeded",
          quotaExceeded: true,
          freeEmailsUsed: Math.max(freeUsed, FREE_EMAILS_PER_ACCOUNT),
          freeEmailsMax: FREE_EMAILS_PER_ACCOUNT,
        },
        { status: 402 },
      );
    }
  }

  const refundAllowance = async () => {
    if (isPro) return;
    if (hadCredits) {
      await db
        .update(users)
        .set({ emailCredits: sql`${users.emailCredits} + 1` })
        .where(eq(users.id, user.id));
    } else {
      await db
        .update(users)
        .set({ freeEmailsUsed: sql`GREATEST(0, ${users.freeEmailsUsed} - 1)` })
        .where(eq(users.id, user.id));
    }
  };

  // Development-only example accounts and missing dev SMTP remain visibly simulated.
  if (!smtpActive || user.email === "demo@postai.app") {
    return NextResponse.json(
      {
        ok: true,
        demo: true,
        freeEmailsRemaining: isPro
          ? null
          : hadCredits
            ? null
            : Math.max(0, FREE_EMAILS_PER_ACCOUNT - (freeUsed + 1)),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  try {
    const { demo } = await sendPdfEmail({
      to: data.to,
      subject: data.subject,
      text: data.text,
      pdf,
      filename: data.filename,
      locale: data.locale,
    });
    return NextResponse.json(
      {
        ok: true,
        demo,
        freeEmailsRemaining: isPro
          ? null
          : hadCredits
            ? null
            : Math.max(0, FREE_EMAILS_PER_ACCOUNT - (freeUsed + 1)),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    // The allowance was deducted before the send attempt: give it back so a
    // transient SMTP failure never costs a paid credit or a free email.
    await refundAllowance().catch(() => undefined);
    console.error(
      "[send-email] delivery failed",
      error instanceof Error ? error.message : "unknown",
    );
    return apiError("email_failed", 502);
  }
}
