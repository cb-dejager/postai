import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { systemSettings } from "../src/db/schema";
import { decryptStoredSecret } from "../src/lib/secure-settings";

const baseURL = "http://localhost:3000";
test.use({ baseURL });

const localDatabase = ["localhost", "127.0.0.1"].includes(
  new URL(process.env.DATABASE_URL ?? "postgresql://absent").hostname,
);

test("admin settings encrypt provider secrets before database persistence", async ({
  request,
}) => {
  const password = process.env.ADMIN_PASSWORD;
  const encryptionKey = process.env.POSTAI_SETTINGS_ENCRYPTION_KEY;
  test.skip(
    !localDatabase ||
      !process.env.DATABASE_URL ||
      !password ||
      !encryptionKey,
    "Requires an isolated local DB plus test-only admin/encryption values",
  );
  const [{ db }, { invalidateSettingsCache }] = await Promise.all([
    import("../src/db"),
    import("../src/lib/system-settings"),
  ]);

  try {
    const login = await request.post("/api/admin/login", {
      data: { password },
    });
    expect(login.status()).toBe(200);

    const values = {
      stripeSecretKey: "sk_test_synthetic_only",
      stripeWebhookSecret: "whsec_synthetic_only",
      smtpPass: "synthetic-smtp-password",
    };
    const saved = await request.patch("/api/admin/settings", {
      data: {
        ...values,
        smtpHost: "smtp.example.invalid",
        mailFrom: "synthetic@example.invalid",
      },
    });
    expect(saved.status()).toBe(200);

    const [row] = await db
      .select({
        stripeSecretKey: systemSettings.stripeSecretKey,
        stripeWebhookSecret: systemSettings.stripeWebhookSecret,
        smtpPass: systemSettings.smtpPass,
      })
      .from(systemSettings)
      .where(eq(systemSettings.id, "default"))
      .limit(1);
    expect(row).toBeDefined();
    expect(row?.stripeSecretKey).toMatch(/^enc:v1:/);
    expect(row?.stripeWebhookSecret).toMatch(/^enc:v1:/);
    expect(row?.smtpPass).toMatch(/^enc:v1:/);
    expect(decryptStoredSecret(row?.stripeSecretKey)).toBe(
      values.stripeSecretKey,
    );
    expect(decryptStoredSecret(row?.stripeWebhookSecret)).toBe(
      values.stripeWebhookSecret,
    );
    expect(decryptStoredSecret(row?.smtpPass)).toBe(values.smtpPass);
  } finally {
    await db.delete(systemSettings).where(eq(systemSettings.id, "default"));
    invalidateSettingsCache();
  }
});
