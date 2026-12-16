import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("unknown e-mail signs up with a passkey and only then asks the first name", async ({
  page,
}) => {
  const email = `passkey-e2e-${randomUUID()}@example.invalid`;

  // A virtual authenticator lets headless Chromium run the real WebAuthn
  // ceremonies (create + get) without platform biometrics.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  try {
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.locator("#auth-email").fill(email);
    await expect(page.getByRole("button", { name: "Verder" })).toBeEnabled();
    await page.locator("form button[type=submit]").click();

    // Unknown e-mail → the multi-step sign-up overlay.
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Account aanmaken" })).toBeVisible();

    // Step 1: the passkey is the account's only credential.
    await dialog.getByRole("button", { name: "Passkey instellen" }).click();

    // Step 2: only after the passkey exists does the casual first-name
    // question appear — it feeds the dashboard greeting and mail salutation.
    await expect(dialog.getByRole("heading", { name: "Hoe heet je?" })).toBeVisible();
    await dialog.locator("#signup-first-name").fill("Sanne");
    await dialog.getByRole("button", { name: "Opslaan", exact: true }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: "Hallo, Sanne" })).toBeVisible();
  } finally {
    await cdp
      .send("WebAuthn.removeVirtualAuthenticator", { authenticatorId })
      .catch(() => {});
  }
});

test("passkey sign-in options only exist for known accounts with a passkey", async ({
  request,
}) => {
  const unknown = await request.post("/api/auth/passkey/email-check", {
    data: { email: `nobody-${randomUUID()}@example.invalid` },
  });
  expect(unknown.status()).toBe(200);
  expect(await unknown.json()).toEqual({ exists: false, hasPasskey: false });

  const demo = await request.post("/api/auth/passkey/email-check", {
    data: { email: "demo@postai.app" },
  });
  expect(demo.status()).toBe(200);
  expect(await demo.json()).toEqual({ exists: true, hasPasskey: false });

  // No passkey registered yet → the form falls back to the password step.
  const options = await request.post("/api/auth/passkey/login/options", {
    data: { email: "demo@postai.app" },
  });
  expect(options.status()).toBe(200);
  expect((await options.json()).available).toBe(false);

  const ghost = await request.post("/api/auth/passkey/login/options", {
    data: { email: `ghost-${randomUUID()}@example.invalid` },
  });
  expect(ghost.status()).toBe(200);
  expect((await ghost.json()).available).toBe(false);
});

test("a password account is offered a passkey on the dashboard", async ({ page }) => {
  const email = `legacy-e2e-${randomUUID()}@example.invalid`;
  const password = randomUUID();

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  try {
    // Legacy register form (kept for direct sign-up links and existing tests).
    await page.goto("/login?mode=register", { waitUntil: "networkidle" });
    await page.locator("#auth-name").fill("Legacy Tester");
    await page.locator("#auth-email").fill(email);
    await page.locator("#auth-password").fill(password);
    await page.getByRole("button", { name: "Account aanmaken" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Password-era account → the progressive passkey nudge.
    const prompt = page.getByText("Inloggen met één tik", { exact: true });
    await expect(prompt).toBeVisible();
    await page.getByRole("button", { name: "Passkey instellen" }).click();
    await expect(
      page.getByText("Klaar! De volgende keer log je in met je passkey.", { exact: true }),
    ).toBeVisible();

    // With the credential stored the nudge disappears on the next visit.
    await page.reload();
    await expect(page.getByText("Inloggen met één tik", { exact: true })).toHaveCount(0);
  } finally {
    await cdp
      .send("WebAuthn.removeVirtualAuthenticator", { authenticatorId })
      .catch(() => {});
  }
});
