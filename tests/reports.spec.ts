import { test, expect, request as playwrightRequest } from "@playwright/test";
import { randomUUID } from "node:crypto";

const adminPassword = process.env.ADMIN_PASSWORD;

/** Minimal valid 1×1 PNG for the optional attachment. */
const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/login", { waitUntil: "load" });
  // Best-effort hydration wait: never hang the test on a dev-server hiccup,
  // but give React time to attach the submit handler before clicking.
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => undefined);
  await page.locator("#auth-email").fill("demo@postai.app");
  await page.locator("form button[type=submit]").click();
  await page.locator("#auth-password").fill("demo1234");
  await page.locator("form button[type=submit]").click();
  await expect(page).toHaveURL(/dashboard/);
}

async function fileReport(
  page: import("@playwright/test").Page,
  subject: string,
  withAttachment: boolean,
) {
  await page.goto("/probleem-melden");
  await page.locator("#report-subject").fill(subject);
  await page.locator("#report-category").selectOption("bug");
  await page.locator("#report-priority").selectOption("high");
  await page
    .locator("#report-description")
    .fill("Op mobiel doet de knop om een afspraak toe te voegen niets na de eerste tik.");
  if (withAttachment) {
    await page
      .locator("#report-attachment")
      .setInputFiles({ name: "shot.png", mimeType: "image/png", buffer: PNG_1PX });
  }
  await page.getByRole("button", { name: "Melding versturen" }).click();
  await expect(page.getByText("Bedankt! Je melding is verstuurd.")).toBeVisible();
}

test("a visitor files a report and only that owner can see it", async ({ page, request }) => {
  await signIn(page);
  const subject = `E2E ${randomUUID().slice(0, 8)}`;
  await fileReport(page, subject, true);

  const card = page.locator("li", { hasText: subject });
  await expect(card).toBeVisible();
  await expect(card.getByText("Nieuw")).toBeVisible();
  await expect(card.getByText("shot.png")).toBeVisible();
  await expect(card.getByText("/probleem-melden")).toBeVisible();

  // Owner isolation: a different signed-in account gets an empty list.
  const email = `stranger-${randomUUID()}@example.invalid`;
  const register = await request.post("/api/auth/register", {
    data: { name: "Stranger", email, password: randomUUID() },
  });
  expect(register.status()).toBe(201);
  const { token } = await register.json();
  const list = await request.get("/api/reports", {
    headers: { "x-postai-session": token },
  });
  expect(list.status()).toBe(200);
  expect((await list.json()).items).toEqual([]);
});

test("report attachments are served only to the owner (admin aside)", async ({ request }) => {
  const login = await request.post("/api/auth/login", {
    data: { email: "demo@postai.app", password: "demo1234" },
  });
  expect(login.status()).toBe(200);
  const { token } = await login.json();

  const subject = `Bijlage ${randomUUID().slice(0, 8)}`;
  const created = await request.post("/api/reports", {
    headers: { "x-postai-session": token },
    multipart: {
      subject,
      category: "bug",
      description: "De bijlage moet alleen voor de eigenaar bereikbaar zijn.",
      priority: "normal",
      route: "/agenda",
      attachment: { name: "shot.png", mimeType: "image/png", buffer: PNG_1PX },
    },
  });
  expect(created.status()).toBe(201);
  const report = await created.json();
  expect(report.hasAttachment).toBe(true);

  const own = await request.get(`/api/reports/${report.id}/attachment`, {
    headers: { "x-postai-session": token },
  });
  expect(own.status()).toBe(200);
  expect(own.headers()["content-disposition"]).toContain('filename="shot.png"');
  expect((await own.body()).length).toBeGreaterThan(10);

  // A different signed-in account gets 404 (no id probing), anonymous gets 401.
  const email = `stranger-${randomUUID()}@example.invalid`;
  const register = await request.post("/api/auth/register", {
    data: { name: "Stranger", email, password: randomUUID() },
  });
  const { token: strangerToken } = await register.json();
  const denied = await request.get(`/api/reports/${report.id}/attachment`, {
    headers: { "x-postai-session": strangerToken },
  });
  expect(denied.status()).toBe(404);
  // A brand-new context: the shared `request` fixture still carries cookies
  // from the logins above, which would turn this into a non-owner 404.
  const anonContext = await playwrightRequest.newContext();
  try {
    const anonymous = await anonContext.get(`/api/reports/${report.id}/attachment`);
    expect(anonymous.status()).toBe(401);
  } finally {
    await anonContext.dispose();
  }
});

test("the oversized or wrong-typed attachment is rejected", async ({ request }) => {
  const login = await request.post("/api/auth/login", {
    data: { email: "demo@postai.app", password: "demo1234" },
  });
  const { token } = await login.json();

  const tooBig = await request.post("/api/reports", {
    headers: { "x-postai-session": token },
    multipart: {
      subject: "Te grote bijlage",
      category: "bug",
      description: "Deze bijlage is groter dan de limiet van 1 MB.",
      attachment: { name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(1_100_000) },
    },
  });
  expect(tooBig.status()).toBe(422);
  expect((await tooBig.json()).error).toBe("attachment_too_large");

  const wrongType = await request.post("/api/reports", {
    headers: { "x-postai-session": token },
    multipart: {
      subject: "Verkeerd bestandstype",
      category: "bug",
      description: "Een uitvoerbaar bestand hoort niet als bijlage te kunnen.",
      attachment: { name: "run.exe", mimeType: "application/x-msdownload", buffer: Buffer.from("MZ") },
    },
  });
  expect(wrongType.status()).toBe(422);
  expect((await wrongType.json()).error).toBe("attachment_unsupported");
});

test("admin triages a report and the visitor sees the new status", async ({ page }) => {
  test.skip(!adminPassword, "Set ADMIN_PASSWORD locally for admin tests");
  await signIn(page);
  const subject = `Triage ${randomUUID().slice(0, 8)}`;
  await fileReport(page, subject, false);
  await expect(page.locator("li", { hasText: subject }).getByText("Nieuw")).toBeVisible();

  await page.goto("/admin");
  await page.locator("#admin-password").fill(adminPassword!);
  await page.getByRole("button", { name: "Ontgrendelen" }).click();
  await expect(page.getByText("Print-dashboard", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Meldingen" }).click();
  const adminCard = page.locator("li", { hasText: subject });
  await expect(adminCard).toBeVisible();
  await expect(adminCard.getByText("demo@postai.app")).toBeVisible();
  // Wait for the status PATCH to land before navigating away — aborting the
  // fetch mid-flight would silently keep the old status.
  const [patched] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/admin/reports/") &&
        response.request().method() === "PATCH",
    ),
    adminCard.locator("select").selectOption("resolved"),
  ]);
  expect(patched.status()).toBe(200);
  // The select holds the new value; getByText would also hit the <option>.
  await expect(adminCard.locator("select")).toHaveValue("resolved");

  await page.goto("/probleem-melden");
  const ownCard = page.locator("li", { hasText: subject });
  await expect(ownCard.getByText("Opgelost")).toBeVisible();
});
