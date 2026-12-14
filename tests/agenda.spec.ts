import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import { config } from "dotenv";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { calendarAlarmUTC, calendarGrid, daysUntil, shiftDay, todayInPostZone } from "../src/lib/agenda/dates";
import { toCalendar } from "../src/lib/agenda/ical";
import { readDeadlinePhrase } from "../src/lib/agenda/source";
import type { Deadline } from "../src/lib/agenda/types";
import type { LetterDto } from "../src/lib/types";

config({ path: [".env.local", ".env"], quiet: true });
const baseURL = "http://localhost:3000";
test.use({ baseURL, locale: "nl-NL", reducedMotion: "reduce", viewport: { width: 1420, height: 920 } });
const local = ["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL ?? "postgresql://absent").hostname);

async function account(client: APIRequestContext, testCase: () => Promise<void>) {
  const email = `agenda-${randomUUID()}@example.invalid`;
  const created = await client.post("/api/auth/register", { data: { name: "Agenda Test", email, password: randomUUID() } });
  expect(created.status()).toBe(201);
  try {
    await testCase();
  } finally {
    const { eq } = await import("drizzle-orm");
    const { db } = await import("../src/db");
    const { users } = await import("../src/db/schema");
    await db.delete(users).where(eq(users.email, email));
  }
}

async function exportFile(page: Page, privateTitles = false) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  if (privateTitles) await dialog.getByLabel("Verberg titels in het bestand").check();
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download .ics-bestand" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.ics$/);
  return readFile(await file.path(), "utf-8");
}

test("only literal and complete reply dates become suggestions", () => {
  expect(readDeadlinePhrase("vóór 1 juni 2026")?.exclusive).toBe(true);
  expect(readDeadlinePhrase("bis spätestens 15.05.2026")?.date).toBe("2026-05-15");
  expect(readDeadlinePhrase("spätestens bis zum 3. März 2027")?.date).toBe("2027-03-03");
  expect(readDeadlinePhrase("uiterlijk op 29 februari 2028.")?.date).toBe("2028-02-29");
  for (const untrusted of [null, "", "15-04-2026", "Binnen drie weken", "bis 31.02.2027", "uiterlijk 5 mei", "vor dem 1. Juni 2026 und 3. Juli 2026", "Datum: 14.03.2026", "uiterlijk 4 mei 2028 IBAN"]) {
    expect(readDeadlinePhrase(untrusted)).toBeNull();
  }
});

test("calendar weeks, alarms, DST, text escaping and iCalendar line lengths", () => {
  expect(todayInPostZone(new Date("2027-06-30T22:30:00Z"))).toBe("2027-07-01");
  expect(daysUntil("2027-03-27", "2027-03-29")).toBe(2);
  expect(calendarGrid("2027-05-15")[0]).toBe("2027-04-26");
  expect(calendarAlarmUTC("2027-03-28").toISOString()).toBe("2027-03-28T07:00:00.000Z");
  expect(calendarAlarmUTC("2027-10-31").toISOString()).toBe("2027-10-31T08:00:00.000Z");
  const now = new Date("2027-01-01T13:42:07Z");
  const entry = { id: randomUUID(), updatedAt: now.toISOString(), revision: 4, dueOn: "2027-12-31", title: `Eén; twee, drie\r\nATTENDEE: ${"ö".repeat(105)}` };
  const calendar = toCalendar([{ ...entry, remindDays: 3 }, { ...entry, id: randomUUID(), remindDays: null }], now);
  expect(calendar).toContain("DTEND;VALUE=DATE:20280101");
  expect(calendar).toContain("TRIGGER;VALUE=DATE-TIME:20271228T080000Z");
  expect(calendar).toContain("Eén\\; twee\\, drie\\nATTENDEE:");
  expect(calendar).not.toContain("\r\nATTENDEE:");
  expect(calendar.match(/BEGIN:VALARM/g)).toHaveLength(1);
  expect(calendar.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  expect(calendar.split("\r\n").every((line) => Buffer.byteLength(line) <= 75)).toBeTruthy();
});

test("public date example exports without storing a task or signing in", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Termijnen", exact: true }).click();
  const card = page.locator("#termijnen");
  const date = shiftDay(todayInPostZone(), 14);
  await card.getByLabel("Reactiedatum").fill(date);
  await card.getByLabel("Herinnering").selectOption("7");
  await card.getByRole("button", { name: "Download als .ics" }).click();
  const file = await exportFile(page, true);
  expect(file).toContain("SUMMARY:PostAI · Reactietermijn");
  expect(file).not.toContain("Finanzamt");
  expect(file).toContain(`DTSTART;VALUE=DATE:${date.replaceAll("-", "")}`);
  expect(file).toContain("BEGIN:VALARM");
  expect((await page.request.get("/api/deadlines")).status()).toBe(401);
});

test("linked deadlines are owner scoped, revision checked and survive deletion of the letter", async ({ request, playwright }) => {
  test.skip(!local, "Local test database only");
  const other = await playwright.request.newContext({ baseURL });
  const values = { title: "Steuerbescheid controleren", dueOn: "2028-02-29", remindDays: 3 };
  try {
    await account(request, async () => {
      const profile = await (await request.post("/api/profiles", { data: { label: "Test", fullName: "Testpersoon" } })).json();
      for (const invalid of [{ dueOn: "2027-02-29" }, { remindDays: -1 }, { title: "  " }, { remindDays: 15 }, { userId: randomUUID() }]) {
        expect((await request.post("/api/deadlines", { data: { ...values, ...invalid } })).status()).toBe(422);
      }
      const result = await request.post("/api/deadlines", { data: { ...values, draft: { title: "Testconcept", senderProfileId: profile.id } } });
      expect(result.status()).toBe(201);
      const entry: Deadline = await result.json();
      expect(entry.letter?.title).toBe("Testconcept");
      expect(entry.letter?.status).toBe("draft");
      const path = `/api/deadlines/${entry.id}`;
      await account(other, async () => {
        expect((await other.get(path)).status()).toBe(404);
        expect((await other.patch(path, { data: { completed: true } })).status()).toBe(404);
        expect((await other.delete(path)).status()).toBe(404);
        expect((await other.post("/api/deadlines", { data: { ...values, letterId: entry.letterId } })).status()).toBe(404);
        expect((await other.post("/api/deadlines", { data: { ...values, draft: { title: "Test", senderProfileId: profile.id } } })).status()).toBe(404);
        expect((await (await other.get("/api/letters")).json()).items).toHaveLength(0);
        expect((await (await other.get("/api/deadlines")).json()).items).toHaveLength(0);
      });
      const first = await request.patch(path, { data: { title: "Gewijzigde titel", revision: entry.revision } });
      expect(first.status()).toBe(200);
      expect((await request.patch(path, { data: { revision: entry.revision, note: "ouder" } })).status()).toBe(409);
      expect((await request.delete(`${path}?revision=${entry.revision}`)).status()).toBe(409);
      expect((await request.delete(`/api/letters/${entry.letterId}`)).status()).toBe(200);
      const detached: Deadline = await (await request.get(path)).json();
      expect(detached.title).toBe("Gewijzigde titel");
      expect(detached.letter).toBeNull();
      expect(detached.letterId).toBeNull();
      expect((await request.delete(path)).status()).toBe(200);
      expect((await request.get(path)).status()).toBe(404);
    });
  } finally { await other.dispose(); }
});

test("confirm a scanned deadline and reopen its saved draft with the correct client", async ({ page }) => {
  test.skip(!local || !!process.env.OPENAI_API_KEY, "Local example mode only");
  await account(page.request, async () => {
    const profile = await (await page.request.post("/api/profiles", { data: {
      label: "Dossier Janssen", fullName: "Eva Janssen", street: "Bosweg 12", country: "NL", city: "Venlo", postalCode: "1234 AB",
    } })).json();
    await page.goto(`/generator?profileId=${profile.id}`);
    await expect(page.getByRole("main").getByRole("combobox", { name: "Afzenderprofiel" })).toHaveValue(profile.id);
    await page.getByRole("button", { name: "Finanzamt-brief" }).click();
    await page.getByRole("button", { name: "Analyseer met AI" }).click();
    await expect(page.locator("blockquote")).toContainText("bis spätestens 15.05.2026");
    const add = page.getByRole("button", { name: "In agenda zetten" });
    await add.click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Annuleren" }).click();
    expect((await (await page.request.get("/api/deadlines")).json()).items).toHaveLength(0);
    expect((await (await page.request.get("/api/letters")).json()).items).toHaveLength(0);
    await add.click();
    await dialog.getByLabel("Wat moet je doen?").fill("Bewijs van reiskosten aanleveren");
    await dialog.getByLabel("Actiedatum").fill(shiftDay(todayInPostZone(), 8));
    await dialog.locator("#deadline-note").fill("Privé-notitie alleen in agenda");
    await dialog.getByLabel("Herinnering").selectOption("3");
    await dialog.getByRole("button", { name: "Concept en termijn opslaan" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText("In je agenda", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Bijwerken", exact: true }).click();
    await expect(page.getByRole("button", { name: "Bijwerken", exact: true })).toBeEnabled();
    const records: LetterDto[] = (await (await page.request.get("/api/letters")).json()).items;
    expect(records).toHaveLength(1);
    expect(records[0].deadlineHint?.date).toBe("2026-05-15");
    expect(records[0].senderProfileId).toBe(profile.id);
    await page.getByRole("link", { name: "Bekijk agenda" }).click();
    await page.getByRole("link", { name: records[0].title, exact: true }).click();
    await expect(page.locator("#detail-sender")).toHaveValue(profile.id);
    await expect(page.locator("#print-area")).toContainText("Eva Janssen");
    await expect(page.locator("#print-area")).not.toContainText("Privé-notitie");
    await page.request.delete(`/api/profiles/${profile.id}`);
    await page.reload();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("cliëntprofiel is niet beschikbaar");
    await expect(page.locator("#print-area")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Verzenden", exact: true })).toBeDisabled();
    await page.locator("#detail-sender").selectOption("local");
    const save = page.waitForResponse((r) => r.request().method() === "PATCH" && r.url().includes("/api/letters/"));
    await page.getByRole("button", { name: "Opslaan", exact: true }).click();
    expect((await save).status()).toBe(200);
    await page.reload();
    await expect(page.locator("#print-area")).toContainText("Agenda Test");
  });
});

test("mobile agenda CRUD, reminder filter, day selection and bilingual toggle", async ({ page }) => {
  test.skip(!local, "Local test database only");
  await account(page.request, async () => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/agenda");
    await expect(page.getByRole("heading", { name: "Geen openstaande termijnen", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Nieuwe termijn" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Wat moet je doen?").fill("Reactie op de zorgtoeslag");
    await dialog.getByRole("button", { name: "Morgen", exact: true }).click();
    await dialog.getByLabel("Herinnering").selectOption("1");
    await dialog.getByLabel(/Notitie/).fill("Privé afspraak");
    await dialog.getByRole("button", { name: "Termijn opslaan" }).click();
    await expect(dialog).toHaveCount(0);
    await page.reload();
    const title = "Reactie op de zorgtoeslag";
    await page.getByRole("button", { name: /Herinneringen \(1\)/ }).click();
    await expect(page.getByRole("button", { name: title, exact: true })).toBeVisible();
    await page.locator("#date-board").waitFor({ state: "hidden" });
    await page.locator('[aria-controls="date-board"]').click();
    const target = shiftDay(todayInPostZone(), 1);
    await page.locator(`[data-day="${target}"]`).click();
    await expect(page.getByRole("button", { name: "Alle datums" })).toBeVisible();
    await page.getByRole("button", { name: `Bewerk termijn: ${title}` }).click();
    await dialog.getByLabel("Wat moet je doen?").fill("Toeslag herzien");
    await dialog.getByRole("button", { name: "Opslaan", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByRole("button", { name: "Alle datums" }).click();
    await page.getByRole("button", { name: "Agenda downloaden" }).click();
    const calendar = await exportFile(page);
    expect(calendar).toContain("Toeslag herzien");
    expect(calendar).not.toContain("Privé afspraak");
    await page.getByRole("button", { name: "Afronden: Toeslag herzien" }).click();
    await page.getByRole("button", { name: /Afgerond \(1\)/ }).click();
    await page.getByRole("button", { name: "Duits", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Mein Fristenkalender" })).toBeVisible();
    await page.getByRole("button", { name: "Wieder öffnen: Toeslag herzien" }).click();
    await page.getByRole("button", { name: /Offen \(1\)/ }).click();
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBeTruthy();
    await page.getByRole("button", { name: "Frist bearbeiten: Toeslag herzien" }).click();
    await dialog.getByRole("button", { name: "Löschen", exact: true }).click();
    await dialog.getByRole("button", { name: "Ja, löschen" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Keine offenen Fristen", exact: true })).toBeVisible();
    expect((await (await page.request.get("/api/deadlines")).json()).items).toHaveLength(0);
  });
});
