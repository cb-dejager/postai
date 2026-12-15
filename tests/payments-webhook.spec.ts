import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { db } from "../src/db";
import { stripeCreditGrants, users } from "../src/db/schema";

const baseURL = "http://localhost:3000";
test.use({ baseURL });

const webhookSecret = process.env.RUN_LOCAL_STRIPE_WEBHOOK_E2E === "1"
  ? process.env.STRIPE_WEBHOOK_SECRET ?? ""
  : "";
const localDatabase = ["localhost", "127.0.0.1"].includes(
  new URL(process.env.DATABASE_URL ?? "postgresql://absent").hostname,
);

async function createSyntheticUser(request: APIRequestContext) {
  const email = `webhook-${randomUUID()}@example.invalid`;
  const response = await request.post("/api/auth/register", {
    data: { name: "Synthetic Webhook User", email, password: randomUUID() },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return { id: body.user.id as string, email };
}

async function sendSignedEvent(
  request: APIRequestContext,
  type: string,
  object: Record<string, unknown>,
) {
  const payload = JSON.stringify({
    id: `evt_test_${randomUUID()}`,
    object: "event",
    api_version: "2025-01-27.acacia",
    created: Math.floor(Date.now() / 1000),
    data: { object },
    livemode: false,
    pending_webhooks: 1,
    request: null,
    type,
  });
  const signature = Stripe.webhooks.generateTestHeaderString({
    payload,
    secret: webhookSecret!,
  });
  return request.post("/api/stripe/webhook", {
    data: payload,
    headers: {
      "content-type": "application/json",
      "stripe-signature": signature,
    },
  });
}

test("duplicate paid Checkout Session webhook grants email credits once", async ({
  request,
}) => {
  test.skip(
    !localDatabase ||
      !webhookSecret ||
      process.env.RUN_LOCAL_STRIPE_WEBHOOK_E2E !== "1" ||
      !process.env.DATABASE_URL,
    "Requires the isolated DB and explicit local synthetic-webhook mode",
  );
  const user = await createSyntheticUser(request);
  const sessionId = `cs_test_${randomUUID()}`;
  const session = {
    id: sessionId,
    object: "checkout.session",
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    payment_method_types: ["card"],
    metadata: { userId: user.id, kind: "email_credits", credits: "10" },
  };

  try {
    const first = await sendSignedEvent(
      request,
      "checkout.session.completed",
      session,
    );
    const duplicateDelivery = await sendSignedEvent(
      request,
      "checkout.session.async_payment_succeeded",
      session,
    );
    expect(first.status()).toBe(200);
    expect(duplicateDelivery.status()).toBe(200);

    const [storedUser] = await db
      .select({ emailCredits: users.emailCredits })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);
    const [grant] = await db
      .select({ stripeSessionId: stripeCreditGrants.stripeSessionId })
      .from(stripeCreditGrants)
      .where(eq(stripeCreditGrants.stripeSessionId, sessionId))
      .limit(1);

    expect(storedUser?.emailCredits).toBe(10);
    expect(grant?.stripeSessionId).toBe(sessionId);
  } finally {
    await db.delete(users).where(eq(users.id, user.id));
  }
});

test("subscription lifecycle webhook updates entitlement and refuses another subscription", async ({
  request,
}) => {
  test.skip(
    !localDatabase ||
      !webhookSecret ||
      process.env.RUN_LOCAL_STRIPE_WEBHOOK_E2E !== "1" ||
      !process.env.DATABASE_URL,
    "Requires the isolated DB and explicit local synthetic-webhook mode",
  );
  const user = await createSyntheticUser(request);
  const subscriptionId = `sub_test_${randomUUID()}`;
  const subscription = (status: string, id = subscriptionId) => ({
    id,
    object: "subscription",
    status,
    metadata: { userId: user.id, kind: "pro" },
  });

  try {
    const created = await sendSignedEvent(
      request,
      "customer.subscription.created",
      subscription("active"),
    );
    expect(created.status()).toBe(200);
    let [storedUser] = await db
      .select({
        plan: users.plan,
        stripeSubscriptionId: users.stripeSubscriptionId,
        subscriptionStatus: users.subscriptionStatus,
      })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);
    expect(storedUser).toMatchObject({
      plan: "pro",
      stripeSubscriptionId: subscriptionId,
      subscriptionStatus: "active",
    });

    const delinquent = await sendSignedEvent(
      request,
      "customer.subscription.updated",
      subscription("past_due"),
    );
    expect(delinquent.status()).toBe(200);
    [storedUser] = await db
      .select({
        plan: users.plan,
        stripeSubscriptionId: users.stripeSubscriptionId,
        subscriptionStatus: users.subscriptionStatus,
      })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);
    expect(storedUser).toMatchObject({
      plan: "free",
      subscriptionStatus: "past_due",
    });

    const wrongSubscription = await sendSignedEvent(
      request,
      "customer.subscription.created",
      subscription("active", `sub_other_${randomUUID()}`),
    );
    expect(wrongSubscription.status()).toBe(200);
    [storedUser] = await db
      .select({
        plan: users.plan,
        stripeSubscriptionId: users.stripeSubscriptionId,
        subscriptionStatus: users.subscriptionStatus,
      })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);
    expect(storedUser).toMatchObject({
      plan: "free",
      stripeSubscriptionId: subscriptionId,
    });

    const cancelled = await sendSignedEvent(
      request,
      "customer.subscription.deleted",
      subscription("canceled"),
    );
    expect(cancelled.status()).toBe(200);
    [storedUser] = await db
      .select({
        plan: users.plan,
        stripeSubscriptionId: users.stripeSubscriptionId,
        subscriptionStatus: users.subscriptionStatus,
      })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);
    expect(storedUser).toMatchObject({
      plan: "free",
      subscriptionStatus: "canceled",
    });
  } finally {
    await db.delete(users).where(eq(users.id, user.id));
  }
});
