import { expect, test, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { users } from "../src/db/schema";

const baseURL = "http://localhost:3000";
test.use({ baseURL });

const localDatabase = ["localhost", "127.0.0.1"].includes(
  new URL(process.env.DATABASE_URL ?? "postgresql://absent").hostname,
);

const pdfBase64 = Buffer.from(`%PDF-1.4\n${"0".repeat(160)}`).toString("base64");

async function registerUser(request: APIRequestContext, email: string, password: string) {
  const response = await request.post("/api/auth/register", {
    data: { name: "Quota Tester", email, password },
  });
  expect(response.status()).toBe(201);
}

function sendPayload() {
  return {
    to: "ontvanger@example.invalid",
    subject: "Kwota-test",
    text: "Hallo, dit is een testbericht.",
    pdfBase64,
    filename: "brief.pdf",
    locale: "nl" as const,
  };
}

test("the free email allowance is enforced exactly three times", async ({ request }) => {
  test.skip(
    !localDatabase || !process.env.DATABASE_URL,
    "Requires the isolated local test database",
  );
  const email = `quota-${randomUUID()}@example.invalid`;
  const password = randomUUID();
  await registerUser(request, email, password);

  try {
    // Three sends fit the free allowance; each one reports the remaining budget.
    for (const expectedRemaining of [2, 1, 0]) {
      const send = await request.post("/api/send-email", { data: sendPayload() });
      expect(send.status()).toBe(200);
      const body = await send.json();
      expect(body.freeEmailsRemaining).toBe(expectedRemaining);
    }

    // The fourth send must be refused with the quota payload instead of going out.
    const refused = await request.post("/api/send-email", { data: sendPayload() });
    expect(refused.status()).toBe(402);
    const body = await refused.json();
    expect(body.error).toBe("email_quota_exceeded");
    expect(body.quotaExceeded).toBe(true);
    expect(body.freeEmailsMax).toBe(3);

    // The database agrees: exactly three consumed, not more (no double charge).
    const [row] = await db
      .select({ freeEmailsUsed: users.freeEmailsUsed, emailCredits: users.emailCredits })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    expect(row?.freeEmailsUsed).toBe(3);
    expect(row?.emailCredits).toBe(0);
  } finally {
    await db.delete(users).where(eq(users.email, email));
  }
});

test("send-email refuses an unauthenticated caller", async ({ request }) => {
  const response = await request.post("/api/send-email", { data: sendPayload() });
  expect(response.status()).toBe(401);
});
