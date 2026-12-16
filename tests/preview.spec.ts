import { test, expect, type Page } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { users } from "../src/db/schema";

// Deliberately restricted to a local build; credentials should never go to an arbitrary URL.
config({ path: [".env.local", ".env"], quiet: true });
const baseURL = "http://localhost:3000";
const adminPassword = process.env.ADMIN_PASSWORD;
const parent = createServer((req, res) => {
  const page = req.url === "/admin" ? "admin" : req.url === "/login" ? "login" : "";
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><iframe title="preview" style="position:fixed;inset:0;border:none;width:100%;height:100%" src="${baseURL}/${page}"></iframe>`);
});
let parentURL: string;

test.beforeAll(async () => {
  await new Promise<void>((resolve) => parent.listen(0, "127.0.0.1", resolve));
  const address = parent.address();
  if (!address || typeof address === "string") throw new Error("Cannot start iframe test host");
  parentURL = `http://127.0.0.1:${address.port}`;
});
test.afterAll(() => { parent.close(); });
test.use({ baseURL, viewport: { width: 1360, height: 900 }, reducedMotion: "reduce" });

/** Model an embedded browser that blocks the actual storage property getters, not just setItem. */
async function restrictedFrame(page: Page, route: "/" | "/admin" | "/login", tabStorage = false) {
  await page.addInitScript((allowTabStorage) => {
    if (window.top === window) return;
    const deny = () => { throw new DOMException("Storage denied in preview", "SecurityError"); };
    if (!allowTabStorage) Object.defineProperty(window, "sessionStorage", { get: deny });
    Object.defineProperty(window, "localStorage", { get: deny });
    Object.defineProperty(document, "cookie", { set: deny, get: deny });
    const original = window.fetch.bind(window);
    window.fetch = (resource, init) => {
      const headers = new Headers(init?.headers);
      // Preview gateways may filter custom admin headers.
      headers.delete("x-postai-admin");
      return original(resource, { ...init, credentials: "omit", headers });
    };
  }, tabStorage);
  await page.goto(parentURL + route);
  return page.frameLocator('iframe[title="preview"]');
}

test("admin: rejected password, restricted iframe, refresh, German and lock", async ({ page }) => {
  test.skip(!adminPassword, "Set ADMIN_PASSWORD locally for admin tests");
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  const frame = await restrictedFrame(page, "/admin");
  const input = frame.locator("#admin-password");
  await expect(input).toBeVisible();
  const invalid = randomUUID();
  await input.fill(invalid);
  await frame.getByRole("button", { name: "Ontgrendelen" }).click();
  await expect(frame.getByText("Onjuist admin-wachtwoord.")).toBeVisible();
  await expect(input).toHaveValue(invalid);
  await input.fill(adminPassword!);
  await frame.getByRole("button", { name: "Ontgrendelen" }).click();
  await expect(frame.getByRole("heading", { name: "Print-dashboard" })).toBeVisible();
  const refresh = page.waitForResponse((r) => r.url().endsWith("/api/admin/orders") && r.request().method() === "POST");
  await frame.getByRole("button", { name: "Vernieuwen" }).click();
  expect((await refresh).status()).toBe(200);
  await frame.getByRole("button", { name: "Duits", exact: true }).click();
  await expect(frame.getByRole("heading", { name: "Druck-Dashboard" })).toBeVisible();
  await frame.getByRole("button", { name: "Sperren" }).click();
  await expect(frame.getByRole("heading", { name: "Admin-Zugang" })).toBeVisible();
  expect(errors.map((error) => error.name)).toEqual([]);
});

test("admin: tab fallback survives reload when localStorage is still denied", async ({ page }) => {
  test.skip(!adminPassword, "Set ADMIN_PASSWORD locally for admin tests");
  const frame = await restrictedFrame(page, "/admin", true);
  await frame.locator("#admin-password").fill(adminPassword!);
  await frame.getByRole("button", { name: "Ontgrendelen" }).click();
  await expect(frame.getByText("Print-dashboard", { exact: true })).toBeVisible();
  await page.reload();
  await expect(frame.getByText("Print-dashboard", { exact: true })).toBeVisible();
  await frame.getByRole("button", { name: "Vergrendelen" }).click();
  await expect(frame.locator("#admin-password")).toBeVisible();
  await page.reload();
  await expect(frame.locator("#admin-password")).toBeVisible();
});

test("admin: a locked session is invalid even if a previous token is retained", async ({ request }) => {
  test.skip(!adminPassword, "Set ADMIN_PASSWORD locally for admin tests");
  expect((await request.get("/api/admin/orders")).status()).toBe(401);
  const login = await request.post("/api/admin/login", { data: { password: adminPassword } });
  expect(login.status()).toBe(200);
  const { token } = await login.json();
  expect((await request.get("/api/admin/orders")).status()).toBe(200);
  expect((await request.post("/api/admin/logout")).status()).toBe(200);
  expect((await request.get("/api/admin/orders", { headers: { "x-postai-admin": token } })).status()).toBe(401);
  expect((await request.post("/api/admin/orders", { data: { sessionToken: token } })).status()).toBe(401);
});

test("admin: select paid letters, export one PDF, never mark them sent on download", async ({ page }) => {
  test.skip(!adminPassword, "Set ADMIN_PASSWORD locally for admin tests");
  await page.goto("/admin");
  await page.locator("#admin-password").fill(adminPassword!);
  await page.getByRole("button", { name: "Ontgrendelen" }).click();
  await expect(page.getByText("Print-dashboard", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Print-dashboard", { exact: true })).toBeVisible();
  const selectAll = page.getByLabel("Selecteer alle te versturen brieven in beeld");
  const rows = page.locator("tbody input[type=checkbox]");
  const count = await rows.count();
  if (count >= 2) {
    await selectAll.check();
    await expect(page.getByText(`${count} geselecteerd`)).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download printbundel" }).click();
    const pdf = await readFile(await (await download).path());
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length).toBeGreaterThanOrEqual(count);
    await expect(rows).toHaveCount(count);
    await page.getByRole("button", { name: "Selectie wissen" }).click();
    await expect(selectAll).not.toBeChecked();
    await page.getByRole("button", { name: "Markeer als Verstuurd" }).first().click();
    await page.getByRole("button", { name: "Annuleren" }).click();
    await expect(rows).toHaveCount(count);
  }
  await page.getByRole("button", { name: "Vergrendelen" }).click();
  await expect(page.locator("#admin-password")).toBeVisible();
});

test("demo signs in from home without cookies or browser storage and loads protected pages", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  const frame = await restrictedFrame(page, "/");
  await frame.getByRole("button", { name: "Probeer de demo", exact: true }).click();
  await expect(frame.getByRole("heading", { name: "Hallo, Jan" })).toBeVisible();
  await frame.getByRole("link", { name: "Mijn brieven", exact: true }).click();
  await expect(frame.getByRole("heading", { name: "Mijn brieven", exact: true })).toBeVisible();
  await expect(frame.locator("tbody tr").first()).toBeVisible();
  await frame.getByRole("navigation", { name: "Werkruimte" }).getByRole("link", { name: "Nieuwe brief", exact: true }).click();
  await expect(frame.locator("#instruction")).toBeVisible();
  await frame.getByRole("button", { name: "Uitloggen" }).click();
  await expect(frame.getByRole("button", { name: "Probeer de demo", exact: true })).toBeVisible();
  expect(errors.map((error) => error.name)).toEqual([]);
});

test("mobile navigation and public example work without authentication", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const publicHeading = page.getByRole("heading", { level: 1 });
  const officialLogo = page.locator('header a[aria-label="CollaBrains PostAI"] img');
  for (const [width, height] of [[320, 720], [375, 812], [768, 1024], [1024, 768], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await expect(publicHeading).toBeVisible();
    await expect(officialLogo).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px viewport overflow`).toBeTruthy();
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(officialLogo).toHaveAttribute("src", /collabrains-logo[.]png/);
  await page.getByRole("button", { name: "Bekijk voorbeeldbrief" }).click();
  await expect(page.locator('[role="dialog"] #print-area')).toBeVisible();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Afdrukken", exact: true })).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByRole("button", { name: "Download Print-PDF" })).toBeInViewport({ ratio: 1 });
  await page.emulateMedia({ media: "print" });
  const address = await page.locator('[data-block="address"]').first().evaluate((el) => {
    const { x, y } = el.getBoundingClientRect();
    return [x * 25.4 / 96, y * 25.4 / 96];
  });
  expect(address[0]).toBeCloseTo(20, 1);
  expect(address[1]).toBeCloseTo(45, 1);
  const sample = await page.pdf({ preferCSSPageSize: true });
  expect(sample.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length).toBe(1);
  await page.emulateMedia({ media: "screen" });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Menu openen" }).click();
  await page.locator("#mobile-nav").getByRole("link", { name: "Admin", exact: true }).click();
  await expect(page.locator("#admin-password")).toBeVisible();
});

test("regular login uses the cookie and all main mobile views fit", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.locator("#auth-email").fill("demo@postai.app");
  await page.locator("form button[type=submit]").click();
  // Known e-mail without a passkey → the password step appears.
  await expect(page.locator("#auth-password")).toBeVisible();
  await page.locator("#auth-password").fill("demo1234");
  await page.locator("form button[type=submit]").click();
  await expect(page.getByRole("heading", { name: "Hallo, Jan" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("postai.iframe_session"))).toBeNull();
  for (const route of ["dashboard", "agenda", "brieven", "sjablonen", "checkout", "generator", "bestellingen", "profiel"]) {
    // Authenticated pages keep background API requests active; wait for the actual route
    // landmark and fonts instead of relying on the flaky global `networkidle` heuristic.
    await page.goto(`/${route}`, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(`/${route}`);
    await expect(page.getByRole("main")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, `${route} scroll width`).toBeLessThanOrEqual(375);
  }
  await page.getByRole("button", { name: "Menu openen" }).click();
  await page.getByRole("button", { name: "Uitloggen" }).click();
  await expect(page.getByRole("button", { name: "Probeer de demo", exact: true })).toBeVisible();
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);
});

test("multipage print, live A4 preview and jsPDF have the same page count", async ({ page }) => {
  await page.goto("/login?next=/generator");
  await page.getByRole("button", { name: "Probeer de demo" }).click();
  await page.getByRole("button", { name: /Brief versturen/ }).click();
  await page.getByRole("button", { name: "Fictief Duits voorbeeld" }).click();
  await page.getByRole("button", { name: "Analyseer met AI" }).click();
  // Wizard navigation: step back to the compose view and forward again without
  // losing the analyzed result.
  await page.getByRole("button", { name: "Terug", exact: true }).click();
  await expect(page.locator("#instruction")).toBeVisible();
  await page.getByRole("button", { name: "Volgende: resultaat controleren", exact: true }).click();
  await expect(page.locator("#body")).toBeVisible();
  await page.locator("#body").fill(Array.from({ length: 95 }, (_, i) => `Testregel ${i + 1}`).join("\n"));
  await expect(page.getByText("Pagina 1 van 3")).toBeVisible();
  await page.getByRole("button", { name: "Volgende pagina" }).click();
  await page.getByRole("button", { name: "Volgende pagina" }).click();
  await expect(page.getByText("Testregel 95", { exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Genereer Print-klare PDF" }).click();
  const saved = await readFile(await (await download).path());
  const printed = await page.pdf({ preferCSSPageSize: true });
  for (const pdf of [saved, printed]) {
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length).toBe(3);
  }
  await page.getByRole("button", { name: "Uitloggen" }).click();
  await expect(page.getByRole("button", { name: "Probeer de demo", exact: true })).toBeVisible();
});

test("temporary user: register, save in memory, generate, registered demo mail and track shipment in a blocked iframe", async ({ page }) => {
  // This single flow covers several authenticated routes plus a synthetic checkout in a
  // deliberately restricted iframe, so give it more headroom on slower CI runners.
  test.setTimeout(120_000);
  const url = new URL(process.env.DATABASE_URL || "postgresql://absent");
  test.skip(!adminPassword || !!process.env.STRIPE_SECRET_KEY || !!process.env.OPENAI_API_KEY || !["localhost", "127.0.0.1"].includes(url.hostname), "Requires local test database and demo mode");
  const email = `postai-e2e-${randomUUID()}@example.invalid`;
  const tracking = `DEMO-${randomUUID().slice(0, 8)}`;
  try {
    const frame = await restrictedFrame(page, "/");
    await frame.getByRole("link", { name: "Kies aangetekend" }).click();
    await frame.locator("#auth-name").fill("Voorbeeld Klant");
    await frame.locator("#auth-email").fill(email);
    await frame.locator("#auth-password").fill(randomUUID());
    // This CTA registers with ?shipping=registered, which is enough context to
    // skip the welcome step and open the letter generator directly.
    await frame.getByRole("button", { name: "Account aanmaken" }).click();
    await expect(frame.locator("#instruction")).toBeVisible();
    await frame.getByRole("navigation").getByRole("link", { name: "Mijn gegevens" }).click();
    await expect(frame.locator("#fullName")).toHaveValue("Voorbeeld Klant");
    await frame.locator("#street").fill("Voorbeeldweg 1");
    await frame.locator("#country").selectOption("NL");
    await frame.locator("#postalCode").fill("1234 AB");
    await frame.locator("#city").fill("Maastricht");
    await frame.getByRole("button", { name: "Opslaan", exact: true }).click();
    await expect(frame.getByText(/Browseropslag is geblokkeerd/)).toBeVisible();
    // setMode replaces the URL, so history.back() returns to /generator?mode=letter
    // (letter mode) rather than the welcome step.
    await frame.locator("body").evaluate(() => window.history.back());
    await expect(frame.locator("#instruction")).toBeVisible();
    await frame.getByRole("button", { name: "Fictief Nederlands voorbeeld" }).click();
    await frame.getByRole("button", { name: "Analyseer met AI" }).click();
    await expect(frame.locator("#recipient-display")).toContainText("PostAI Voorbeeldloket");
    await expect(frame.locator("#print-area")).toContainText("Voorbeeld Klant");
    await expect(frame.locator("blockquote")).toContainText("vóór 15 januari 2027");
    await frame.getByRole("button", { name: "In agenda zetten" }).click();
    const planner = frame.getByRole("dialog");
    await expect(planner.locator("#deadline-day")).toHaveValue("");
    await planner.locator("#deadline-title").fill("Nabellen over mijn aanvraag");
    await planner.getByRole("button", { name: "Over 7 dagen", exact: true }).click();
    await planner.locator("#deadline-note").fill("Niet afdrukken: privé-agendapunt");
    await planner.getByRole("button", { name: "Concept en termijn opslaan" }).click();
    await expect(planner).toHaveCount(0);
    await frame.getByRole("button", { name: "Naar verzending & betaling" }).click();
    await expect(frame.getByRole("radio", { name: /Aangetekend/ })).toHaveAttribute("aria-checked", "true");
    await expect(frame.getByText(/Eerstvolgende actie:/)).toBeVisible();
    // Wallet shortcuts are shown directly on the checkout step.
    await expect(frame.getByRole("button", { name: "Apple Pay" })).toBeVisible();
    await expect(frame.getByRole("button", { name: "Google Pay" })).toBeVisible();
    await frame.getByRole("button", { name: /Demo afrekenen.*11,95/ }).click();
    await expect(frame.getByRole("heading", { name: "Demobestelling gelukt" })).toBeVisible();
    await expect(frame.getByRole("button", { name: "Afronden: Nabellen over mijn aanvraag" })).toBeVisible();
    await frame.getByRole("link", { name: "Naar mijn verzendingen" }).click();
    await expect(frame.getByText("PostNL", { exact: true })).toBeVisible();
    await frame.getByRole("link", { name: "Admin print-dashboard" }).click();
    await frame.locator("#admin-password").fill(adminPassword!);
    await frame.getByRole("button", { name: "Ontgrendelen" }).click();
    await frame.getByRole("textbox", { name: "Zoeken" }).fill(email);
    await expect(frame.locator("tbody tr")).toHaveCount(1);
    await expect(frame.locator("tbody tr")).toContainText("Voorbeeld Klant");
    await frame.getByRole("button", { name: "Bekijk A4", exact: true }).click();
    await expect(frame.getByRole("dialog").locator("#print-area")).toContainText("Voorbeeld Klant");
    await expect(frame.getByRole("dialog")).not.toContainText("Niet afdrukken: privé-agendapunt");
    await frame.getByRole("dialog").getByRole("button", { name: "Sluiten" }).click();
    await frame.getByRole("button", { name: "Markeer als Verstuurd" }).click();
    const confirmation = frame.getByRole("dialog");
    await confirmation.locator("#tracking").fill(tracking);
    const shipped = page.waitForResponse((r) => r.request().method() === "PATCH" && r.url().includes("/api/admin/orders/"));
    await confirmation.locator('button[type="submit"]').click();
    expect((await shipped).status()).toBe(200);
    await frame.getByRole("button", { name: "Vergrendelen" }).click();
    await expect(frame.locator("#admin-password")).toBeVisible();
    await frame.locator("body").evaluate(() => window.history.back());
    await expect(frame.getByText(tracking)).toBeVisible();
    await frame.getByRole("navigation").getByRole("link", { name: "Agenda", exact: true }).click();
    await expect(frame.getByRole("button", { name: "Afronden: Nabellen over mijn aanvraag" })).toBeVisible();
  } finally {
    // The random, test-owned account cascades to only this test's letters, sessions and orders.
    await db.delete(users).where(eq(users.email, email));
    // The pool is shared by every spec in this worker; leave it open for the next file.
  }
});

test("cookie notice appears once and can be accepted", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.removeItem("postai.cookieAck"));
  await page.reload();
  const notice = page.getByRole("region", { name: "Cookies" });
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: "Akkoord" }).click();
  await expect(notice).toBeHidden();
  await page.reload();
  await expect(notice).toBeHidden();
});
