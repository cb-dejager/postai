import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { apiError } from "@/lib/api";
import {
  applyCheckoutSession,
  applySubscriptionStatus,
  markOrderFailed,
  resolveStripe,
} from "@/lib/payments";
import { getResolvedSettings, invalidateSettingsCache } from "@/lib/system-settings";

export const dynamic = "force-dynamic";

/**
 * Stripe webhook. Configure in the Stripe Dashboard for:
 *   checkout.session.completed, checkout.session.async_payment_succeeded,
 *   checkout.session.async_payment_failed, checkout.session.expired
 */
export async function POST(req: Request) {
  const [stripe, settings] = await Promise.all([
    resolveStripe(),
    getResolvedSettings(),
  ]);
  const secret = settings.stripeWebhookSecret;
  if (!stripe || !secret) return apiError("not_configured", 503);

  const signature = req.headers.get("stripe-signature");
  if (!signature) return apiError("invalid_input", 400);

  const payload = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch (error) {
    console.error("[stripe webhook] signature verification failed", error);
    return apiError("invalid_input", 400);
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
      case "checkout.session.expired":
        await applyCheckoutSession(event.data.object);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await applySubscriptionStatus(event.data.object);
        break;
      case "checkout.session.async_payment_failed": {
        const orderId = event.data.object.metadata?.orderId;
        if (orderId) await markOrderFailed(orderId);
        break;
      }
      default:
        break;
    }
  } catch (error) {
    console.error("[stripe webhook] handler failed", event.type, error);
    return apiError("generic", 500);
  }

  const readinessEventTypes = new Set([
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed",
    "checkout.session.expired",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
  ]);
  if (readinessEventTypes.has(event.type)) {
    const verifiedAt = new Date();
    await db.insert(systemSettings).values({ id: "default", stripeWebhookVerifiedAt: verifiedAt })
      .onConflictDoUpdate({ target: systemSettings.id, set: { stripeWebhookVerifiedAt: verifiedAt } });
    invalidateSettingsCache();
  }
  return NextResponse.json({ received: true });
}
