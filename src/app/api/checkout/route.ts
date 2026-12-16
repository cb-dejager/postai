import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { letters, orders } from "@/db/schema";
import { apiError, appBaseUrl, parseBody } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { LOCALE_COOKIE, isLocale } from "@/i18n/messages";
import {
  activatePro,
  addEmailCredits,
  markOrderCancelled,
  markOrderPaid,
  resolveStripe,
} from "@/lib/payments";
import {
  CURRENCY,
  EMAIL_CREDIT_PRICES_CENTS,
  PRO_PRICE_CENTS,
  carrierForCountry,
  shippingAmountCents,
} from "@/lib/pricing";
import { fulfillmentIssue } from "@/lib/letters/preflight";
import { checkoutSchema } from "@/lib/validation";
import { isProduction } from "@/lib/provider-errors";
import { getResolvedSettings, isProviderRecentlyVerified } from "@/lib/system-settings";

export const dynamic = "force-dynamic";

async function stripeLocale(): Promise<"nl" | "de"> {
  const jar = await cookies();
  const value = jar.get(LOCALE_COOKIE)?.value;
  return isLocale(value) && value === "de" ? "de" : "nl";
}

/**
 * POST /api/checkout
 *  { kind: "letter", letterId, shippingMethod, sender }  → creates a pending order + Stripe Checkout (payment)
 *  { kind: "subscription" }                              → Stripe Checkout (Pro-abonnement, €14,95/mnd)
 *  { kind: "email_credits", bundle: "single"|"bundle_10"}→ Stripe Checkout / demo credit grant
 * Returns { url } to redirect the browser to. Without Stripe the order or credits are marked paid (demo).
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const parsed = await parseBody(req, checkoutSchema);
  if (!parsed.ok) return parsed.response;

  if (isProduction() && !process.env.NEXT_PUBLIC_APP_URL?.trim()) {
    return apiError("app_url_not_configured", 503);
  }
  if (isProduction() && user.email === "demo@postai.app") {
    return apiError("demo_checkout_disabled", 403);
  }
  const baseUrl = appBaseUrl(req);
  const [resolvedStripe, settings] = await Promise.all([resolveStripe(), getResolvedSettings()]);
  const paymentsReady = Boolean(
    resolvedStripe &&
      settings.stripeSecretKey?.startsWith("sk_live_") &&
      settings.stripeWebhookSecret &&
      isProviderRecentlyVerified(settings.stripeVerifiedAt) &&
      isProviderRecentlyVerified(settings.stripeWebhookVerifiedAt),
  );
  if (isProduction() && !paymentsReady)
    return apiError("payments_not_ready", 503);
  // Simulated checkout exists only for local development, never in production.
  const stripe = !isProduction() && user.email === "demo@postai.app" ? null : resolvedStripe;
  const locale = await stripeLocale();

  // If anything fails after the order row and the letter status were written,
  // roll both back so a Stripe error never leaves an orphan pending order or a
  // letter stuck in "ordered".
  let createdOrderId: string | null = null;

  try {
    if (parsed.data.kind === "subscription") {
      if (!stripe) {
        await activatePro(user.id);
        return NextResponse.json({
          url: `${baseUrl}/checkout/success?plan=pro&demo=1`,
          demo: true,
        });
      }

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        locale,
        allowed_payment_method_types: ["ideal", "sepa_debit", "paypal", "card"],
        customer_email: user.email,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "eur",
              unit_amount: PRO_PRICE_CENTS,
              recurring: { interval: "month" },
              product_data: {
                name: "PostAI Pro-abonnement",
                description:
                  "Onbeperkt brieven & e-mails, voorrang bij het printen",
              },
            },
          },
        ],
        success_url: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/checkout?cancelled=1#pro`,
        metadata: { userId: user.id, kind: "pro" },
        subscription_data: { metadata: { userId: user.id, kind: "pro" } },
      });

      return NextResponse.json({ url: session.url });
    }

    if (parsed.data.kind === "email_credits") {
      const isBundle = parsed.data.bundle === "bundle_10";
      const credits = isBundle ? 10 : 1;
      const amountCents = isBundle
        ? EMAIL_CREDIT_PRICES_CENTS.bundle_10
        : EMAIL_CREDIT_PRICES_CENTS.single;
      const productName = isBundle
        ? "PostAI — E-mailbundel (10 verzendingen)"
        : "PostAI — 1 E-mailverzending";

      if (!stripe) {
        await addEmailCredits(user.id, credits);
        return NextResponse.json({
          url: `${baseUrl}/checkout/success?credits=${credits}&demo=1`,
          demo: true,
        });
      }

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        locale,
        allowed_payment_method_types: ["ideal", "sepa_debit", "paypal", "card"],
        customer_email: user.email,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "eur",
              unit_amount: amountCents,
              product_data: {
                name: productName,
                description: `${credits} ${credits === 1 ? "e-mailverzending" : "e-mailverzendingen"} met print-PDF bijlage`,
              },
            },
          },
        ],
        success_url: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}&credits=${credits}`,
        cancel_url: `${baseUrl}/checkout?cancelled=1`,
        metadata: {
          userId: user.id,
          kind: "email_credits",
          credits: String(credits),
        },
      });

      return NextResponse.json({ url: session.url });
    }

    const { letterId, shippingMethod, sender } = parsed.data;

    const [letter] = await db
      .select()
      .from(letters)
      .where(and(eq(letters.id, letterId), eq(letters.userId, user.id)))
      .limit(1);

    if (!letter) return apiError("not_found", 404);
    if (letter.status === "sent") return apiError("letter_already_sent", 409);
    if (letter.usesClientProfile && !letter.senderProfileId)
      return apiError("sender_missing", 422);
    const issue = fulfillmentIssue(letter);
    if (issue) return apiError(issue, 422);

    const amountCents = shippingAmountCents(shippingMethod);
    const carrier = carrierForCountry(sender.country);
    const now = new Date();

    const [order] = await db
      .insert(orders)
      .values({
        userId: user.id,
        letterId: letter.id,
        shippingMethod,
        carrier,
        amountCents,
        currency: CURRENCY,
        status: "pending_payment",
        snapshot: {
          kind: letter.kind === "form" ? "form" : "letter",
          title: letter.title,
          sender,
          recipient: {
            name: letter.recipientName,
            line1: letter.recipientLine1,
            line2: letter.recipientLine2,
          },
          recipientEmail: letter.recipientEmail || undefined,
          reference: letter.reference,
          subject: letter.subject,
          body: letter.body,
          formFields: Array.isArray(letter.formFields)
            ? letter.formFields.map((field) => ({
                label: field.label,
                value: field.value,
              }))
            : undefined,
          formImageBase64: letter.formImageBase64 || undefined,
          letterDate: now.toISOString(),
        },
      })
      .returning();
    createdOrderId = order.id;

    await db
      .update(letters)
      .set({ status: "ordered", updatedAt: now })
      .where(eq(letters.id, letter.id));

    if (!stripe) {
      await markOrderPaid(order.id, "demo");
      return NextResponse.json({
        url: `${baseUrl}/checkout/success?order=${order.id}&demo=1`,
        demo: true,
      });
    }

    const productName =
      shippingMethod === "registered"
        ? "PostAI – Aangetekend / Einschreiben"
        : "PostAI – Standaard brief";

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      locale,
      allowed_payment_method_types: ["ideal", "sepa_debit", "paypal", "card"],
      customer_email: user.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: amountCents,
            product_data: {
              name: productName,
              description: `${letter.title} · ${carrier === "postnl" ? "PostNL" : "Deutsche Post"}`,
            },
          },
        },
      ],
      success_url: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/checkout?letterId=${letter.id}&cancelled=1`,
      metadata: { orderId: order.id, userId: user.id, kind: "letter" },
      payment_intent_data: { metadata: { orderId: order.id, userId: user.id } },
    });

    await db
      .update(orders)
      .set({ stripeSessionId: session.id, updatedAt: new Date() })
      .where(eq(orders.id, order.id));

    return NextResponse.json({ url: session.url });
  } catch (error) {
    if (createdOrderId) {
      // Cancels the pending order and returns the letter to "ready".
      await markOrderCancelled(createdOrderId).catch(() => undefined);
    }
    console.error("[checkout] failed to create session", error);
    return apiError("checkout_failed", 500);
  }
}
