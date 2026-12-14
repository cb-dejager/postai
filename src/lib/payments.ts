import Stripe from "stripe";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { letters, orders, stripeCreditGrants, users } from "@/db/schema";
import { createNotification } from "@/lib/notifications";
import { getResolvedSettings } from "@/lib/system-settings";
import type { OrderStatus } from "@/lib/types";

/**
 * Stripe Checkout helpers (server-only). Payment methods: iDEAL, PayPal, SEPA Direct Debit and card.
 * iDEAL and SEPA are asynchronous, so order status is also synced by the webhook.
 * Dynamically resolves credentials from database settings before falling back to process.env.
 */

export async function resolveStripe(): Promise<Stripe | null> {
  const settings = await getResolvedSettings();
  return settings.stripeSecretKey ? new Stripe(settings.stripeSecretKey) : null;
}

export async function applySubscriptionStatus(
  subscription: Stripe.Subscription,
): Promise<void> {
  const userId = subscription.metadata.userId;
  if (!userId) return;
  const [user] = await db
    .select({ stripeSubscriptionId: users.stripeSubscriptionId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (
    !user ||
    (user.stripeSubscriptionId && user.stripeSubscriptionId !== subscription.id)
  )
    return;

  const entitled =
    subscription.status === "active" || subscription.status === "trialing";
  await db
    .update(users)
    .set({
      stripeSubscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      plan: entitled ? "pro" : "free",
    })
    .where(eq(users.id, userId));
}

export type CheckoutOutcome =
  | {
      kind: "order";
      orderId: string;
      letterId: string | null;
      status: OrderStatus;
      demo: boolean;
    }
  | { kind: "pro" }
  | { kind: "unknown" };

export async function markOrderPaid(
  orderId: string,
  paymentMethod: string | null,
): Promise<void> {
  const now = new Date();
  const updated = await db
    .update(orders)
    .set({
      status: "paid",
      paidAt: now,
      paymentMethod: paymentMethod ?? undefined,
      updatedAt: now,
    })
    .where(
      and(
        eq(orders.id, orderId),
        inArray(orders.status, ["pending_payment", "failed"]),
      ),
    )
    .returning({
      letterId: orders.letterId,
      userId: orders.userId,
      amountCents: orders.amountCents,
      snapshot: orders.snapshot,
    });

  const paid = updated[0];
  if (!paid) return;

  if (paid.letterId) {
    await db
      .update(letters)
      .set({ status: "ordered", updatedAt: now })
      .where(eq(letters.id, paid.letterId));
  }

  await createNotification(paid.userId, "order_paid", {
    title: paid.snapshot.title,
    orderId,
    amountCents: paid.amountCents,
  });
}

export async function markOrderFailed(orderId: string): Promise<void> {
  await db
    .update(orders)
    .set({ status: "failed", updatedAt: new Date() })
    .where(and(eq(orders.id, orderId), eq(orders.status, "pending_payment")));
}

export async function markOrderCancelled(orderId: string): Promise<void> {
  const now = new Date();
  const updated = await db
    .update(orders)
    .set({ status: "cancelled", updatedAt: now })
    .where(and(eq(orders.id, orderId), eq(orders.status, "pending_payment")))
    .returning({ letterId: orders.letterId });

  const letterId = updated[0]?.letterId;
  if (letterId) {
    await db
      .update(letters)
      .set({ status: "ready", updatedAt: now })
      .where(and(eq(letters.id, letterId), eq(letters.status, "ordered")));
  }
}

export async function activatePro(userId: string): Promise<void> {
  await db.update(users).set({ plan: "pro" }).where(eq(users.id, userId));
}

export async function addEmailCredits(
  userId: string,
  count: number,
): Promise<void> {
  await db
    .update(users)
    .set({ emailCredits: sql`${users.emailCredits} + ${count}` })
    .where(eq(users.id, userId));
}

function paymentMethodOf(session: Stripe.Checkout.Session): string | null {
  return session.payment_method_types?.[0] ?? null;
}

/** Applies the state of a Checkout Session to our database. Idempotent. */
export async function applyCheckoutSession(
  session: Stripe.Checkout.Session,
): Promise<void> {
  if (session.mode === "subscription") {
    const userId = session.metadata?.userId;
    const subscriptionId =
      typeof session.subscription === "string"
        ? session.subscription
        : session.subscription?.id;
    if (userId && subscriptionId && session.status === "complete") {
      await db
        .update(users)
        .set({
          plan: "pro",
          stripeSubscriptionId: subscriptionId,
          subscriptionStatus: "active",
        })
        .where(eq(users.id, userId));
    }
    return;
  }

  if (session.metadata?.kind === "email_credits") {
    const userId = session.metadata.userId;
    const credits = Number(session.metadata.credits) || 0;
    if (!userId || credits <= 0 || session.payment_status !== "paid") return;
    await db.transaction(async (tx) => {
      const [grant] = await tx
        .insert(stripeCreditGrants)
        .values({ stripeSessionId: session.id, userId, credits })
        .onConflictDoNothing()
        .returning({ stripeSessionId: stripeCreditGrants.stripeSessionId });
      if (!grant) return;
      await tx
        .update(users)
        .set({ emailCredits: sql`${users.emailCredits} + ${credits}` })
        .where(eq(users.id, userId));
    });
    return;
  }

  const orderId = session.metadata?.orderId;
  if (!orderId) return;

  if (session.payment_status === "paid") {
    await markOrderPaid(orderId, paymentMethodOf(session));
  } else if (session.status === "expired") {
    await markOrderCancelled(orderId);
  }
}

export async function getOrderOutcome(
  orderId: string,
  userId: string,
): Promise<CheckoutOutcome> {
  const [order] = await db
    .select({
      id: orders.id,
      status: orders.status,
      letterId: orders.letterId,
      paymentMethod: orders.paymentMethod,
    })
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1);

  if (!order) return { kind: "unknown" };
  return {
    kind: "order",
    orderId: order.id,
    letterId: order.letterId,
    status: order.status as OrderStatus,
    demo: order.paymentMethod === "demo",
  };
}

/** Used by the success page: verifies the session with Stripe and syncs our database. */
export async function syncCheckoutSession(
  sessionId: string,
  userId: string,
): Promise<CheckoutOutcome> {
  const stripe = await resolveStripe();
  if (!stripe) return { kind: "unknown" };

  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.metadata?.userId !== userId) return { kind: "unknown" };

  await applyCheckoutSession(session);

  if (session.mode === "subscription") {
    return session.status === "complete"
      ? { kind: "pro" }
      : { kind: "unknown" };
  }

  const orderId = session.metadata?.orderId;
  if (!orderId) return { kind: "unknown" };
  return getOrderOutcome(orderId, userId);
}
