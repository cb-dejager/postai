import { test, expect, type APIRequestContext } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { users } from "../src/db/schema";

config({ path: [".env.local", ".env"], quiet: true });
const baseURL = "http://localhost:3000";
test.use({ baseURL });

const PROFILE = {
  fullName: "Jan de Vries",
  street: "Lindenstraße 14",
  postalCode: "52064",
  city: "Aachen",
  country: "DE",
  email: "jan.devries@example.com",
  phone: "+49 241 555 0148",
  birthDate: "14.03.1984",
  references: [],
};

async function loginDemo(request: APIRequestContext) {
  const res = await request.post("/api/auth/login", {
    data: { email: "demo@postai.app", password: "demo1234" },
  });
  expect(res.status()).toBe(200);
}

test("fill-form demo maps profile fields and detects the bundled sample", async ({ request }) => {
  await loginDemo(request);
  const buffer = await readFile("public/images/sample-mieterselbstauskunft.png");
  const res = await request.post("/api/fill-form", {
    multipart: {
      file: { name: "mieterselbstauskunft.jpg", mimeType: "image/png", buffer },
      instruction: "2 Personen, keine Kinder, Nichtraucher, keine Haustiere, Mietbeginn 01.04.2026",
      profile: JSON.stringify(PROFILE),
      locale: "de",
    },
  });
  expect(res.status()).toBe(200);
  const data = await res.json();
  expect(data.demo).toBe(true);
  expect(data.form_title).toContain("Mieterselbstauskunft");
  const byLabel = Object.fromEntries(data.fields.map((f: { label: string; value: string }) => [f.label, f.value]));
  expect(byLabel["Vorname"]).toBe("Jan");
  expect(byLabel["Name"]).toBe("de Vries");
  expect(byLabel["Gewünschter Mietbeginn"]).toBe("01.04.2026");
  expect(byLabel["Arbeitgeber"]).toBe("");
});

test("sample-letter generator uses clearly synthetic recipients and a future example deadline", async ({ request }) => {
  await loginDemo(request);
  for (const sample of [
    {
      path: "public/images/sample-belastingdienst-brief.png",
      recipient: "PostAI Voorbeeldloket",
      reference: "DEMO-9023.441",
      deadline: "2027-01-15",
    },
    {
      path: "public/images/sample-finanzamt-brief.png",
      recipient: "PostAI Musterstelle",
      reference: "DEMO-201-5043",
      deadline: "2027-01-15",
    },
  ]) {
    const buffer = await readFile(sample.path);
    const response = await request.post("/api/generate-letter", {
      multipart: {
        file: { name: "synthetic-sample.png", mimeType: "image/png", buffer },
        instruction: "",
        profile: JSON.stringify(PROFILE),
        includeDeadline: "1",
      },
    });
    expect(response.status()).toBe(200);
    const letter = await response.json();
    expect(letter.demo).toBe(true);
    expect(letter.ontvanger_naam).toBe(sample.recipient);
    expect(letter.referentie).toBe(sample.reference);
    expect(letter.deadlineHint.date).toBe(sample.deadline);
    expect(letter.brief_inhoud).toMatch(/test/i);
    expect(letter.ontvanger_naam).not.toMatch(/Belastingdienst|Finanzamt/);
  }
});

test("fill-form demo never invents recipient or reference for unknown files", async ({ request }) => {
  await loginDemo(request);
  const buffer = await readFile("public/images/step-document.webp");
  const res = await request.post("/api/fill-form", {
    multipart: {
      file: { name: "document.webp", mimeType: "image/webp", buffer },
      instruction: "",
      profile: JSON.stringify(PROFILE),
      locale: "nl",
    },
  });
  expect(res.status()).toBe(200);
  const data = await res.json();
  expect(data.demo).toBe(true);
  expect(data.recipient_name).toBe("");
  expect(data.fields.length).toBeGreaterThan(0);
});

test("send-email validates input and stays in demo without SMTP", async ({ request }) => {
  await loginDemo(request);
  const invalid = await request.post("/api/send-email", {
    data: { to: "not-an-email", subject: "x", text: "y", pdfBase64: "aGVsbG8=", filename: "x.pdf" },
  });
  expect(invalid.status()).toBe(422);
  const pdfBase64 = Buffer.from(`%PDF-1.4\n${"0".repeat(120)}`, "utf-8").toString("base64");
  const ok = await request.post("/api/send-email", {
    data: { to: "vermieter@beispiel.de", subject: "Mieterselbstauskunft", text: "Anbei", pdfBase64, filename: "formulier.pdf" },
  });
  expect(ok.status()).toBe(200);
  // The shared demo account never delivers real mail.
  expect((await ok.json()).demo).toBe(true);
});

test("email delivery refuses a saved letter with unresolved template placeholders", async ({ request }) => {
  const url = new URL(process.env.DATABASE_URL || "postgresql://absent");
  test.skip(!["localhost", "127.0.0.1"].includes(url.hostname), "Isolated local database only");
  const email = `postai-placeholder-${randomUUID()}@example.invalid`;
  const registered = await request.post("/api/auth/register", {
    data: { name: "Placeholder Test", email, password: randomUUID() },
  });
  expect(registered.status()).toBe(201);
  try {
    const created = await request.post("/api/letters", {
      data: {
        title: "Fristverlängerung",
        subject: "Antrag bis [gewünschtes Datum]",
        body: "Bitte verlängern Sie die Frist bis zum [gewünschtes Datum].",
        recipientName: "Finanzamt",
        recipientLine1: "Musterstraße 1",
        recipientLine2: "12345 Berlin",
        sourceKind: "none",
      },
    });
    expect(created.status()).toBe(201);
    const letter = await created.json();
    const response = await request.post("/api/send-email", {
      data: {
        to: "recipient@example.invalid",
        subject: "Fristverlängerung",
        text: "Anbei finden Sie das Schreiben.",
        pdfBase64: Buffer.from(`%PDF-1.4\\n${"0".repeat(120)}`).toString("base64"),
        filename: "brief.pdf",
        letterId: letter.id,
      },
    });
    expect(response.status()).toBe(422);
    expect((await response.json()).error).toBe("unfinished_template");
  } finally {
    await db.delete(users).where(eq(users.email, email));
  }
});

test("form letter postal flow stores structured fields in the paid snapshot", async ({ request }) => {
  const url = new URL(process.env.DATABASE_URL || "postgresql://absent");
  test.skip(
    !!process.env.STRIPE_SECRET_KEY || !!process.env.OPENAI_API_KEY || !["localhost", "127.0.0.1"].includes(url.hostname),
    "Requires local test database and demo mode",
  );
  const email = `postai-form-${randomUUID()}@example.invalid`;
  try {
    const password = randomUUID();
    const registered = await request.post("/api/auth/register", {
      data: { name: "Formulier Test", email, password },
    });
    expect(registered.status()).toBe(201);

    const buffer = await readFile("public/images/sample-mieterselbstauskunft.png");
    const filled = await request.post("/api/fill-form", {
      multipart: {
        file: { name: "mieterselbstauskunft.jpg", mimeType: "image/png", buffer },
        instruction: "",
        profile: JSON.stringify({ ...PROFILE, fullName: "Formulier Test", email }),
        locale: "de",
      },
    });
    expect(filled.status()).toBe(200);
    const form = await filled.json();
    expect(form.fields.length).toBeGreaterThan(5);

    const created = await request.post("/api/letters", {
      data: {
        kind: "form",
        title: form.form_title,
        subject: form.form_title,
        body: form.fields.map((f: { label: string; value: string }) => `${f.label}: ${f.value || "—"}`).join("\n"),
        summary: form.summary,
        recipientName: "Vermieter GmbH",
        recipientLine1: "Musterstraße 1",
        recipientLine2: "52070 Aachen",
        recipientEmail: "vermieter@beispiel.de",
        formFields: form.fields,
        sourceKind: "image",
        status: "ready",
      },
    });
    expect(created.status()).toBe(201);
    const letter = await created.json();

    const checkout = await request.post("/api/checkout", {
      data: {
        kind: "letter",
        letterId: letter.id,
        shippingMethod: "standard",
        sender: {
          name: "Formulier Test",
          street: "Voorbeeldweg 1",
          postalCode: "1234 AB",
          city: "Maastricht",
          country: "NL",
          email,
          phone: "+31600000000",
        },
      },
    });
    expect(checkout.status()).toBe(200);
    const { url: successUrl, demo } = await checkout.json();
    expect(demo).toBe(true);
    expect(successUrl).toContain("/checkout/success");

    const orders = await (await request.get("/api/orders")).json();
    const order = orders.items.find((o: { letterId: string }) => o.letterId === letter.id);
    expect(order).toBeTruthy();
    expect(order.snapshot.kind).toBe("form");
    expect(order.snapshot.formFields.length).toBe(form.fields.length);
    expect(order.snapshot.recipientEmail).toBe("vermieter@beispiel.de");
  } finally {
    await db.delete(users).where(eq(users.email, email));
    // The pool is shared by every spec in this worker; leave it open for the next file.
  }
});

test("generator form tab fills the sample and downloads a PDF", async ({ page }) => {
  await page.goto("/login?next=/generator%3Fmode%3Dform");
  await page.getByRole("button", { name: "Probeer de demo" }).click();
  await page.waitForURL("**/generator**", { timeout: 15000 });
  await expect(page.getByRole("tab", { name: "Formulier invullen" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Mieterselbstauskunft (DE)" }).click();
  await page.getByRole("button", { name: "Formulier uitlezen" }).click();
  await expect(page.locator("#print-area")).toContainText("Mieterselbstauskunft");
  await expect(page.locator('input[value="Jan"]')).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Genereer Print-klare PDF" }).click();
  const pdf = await readFile(await (await download).path());
  expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  await page.getByRole("button", { name: "Gratis per e-mail" }).click();
  await page.locator("#mail-to").fill("vermieter@beispiel.de");
  await page.getByRole("button", { name: "E-mail versturen" }).click();
  await expect(page.getByText("Demo: e-mail niet echt verzonden")).toBeVisible();
  await page.getByRole("button", { name: "Uitloggen" }).click();
  await expect(page.getByRole("button", { name: "Probeer de demo", exact: true })).toBeVisible();
});

test("public free tool: no account needed, nothing stored, per-visitor rate limit", async ({ request }) => {
  const headers = { "user-agent": `PostAI-Guest-Test-${randomUUID()}` };
  const buffer = await readFile("public/images/sample-mieterselbstauskunft.png");
  const res = await request.post("/api/public/fill-form", {
    headers,
    multipart: {
      file: { name: "mieterselbstauskunft.jpg", mimeType: "image/png", buffer },
      instruction: "2 Personen, keine Haustiere",
      profile: JSON.stringify({ ...PROFILE, references: [] }),
      locale: "de",
    },
  });
  expect(res.status()).toBe(200);
  const data = await res.json();
  expect(data.demo).toBe(true);
  expect(data.form_title).toContain("Mieterselbstauskunft");
  const labels = data.fields.map((f: { label: string }) => f.label);
  expect(labels).toContain("Vorname");
  expect(data.remaining).toBeGreaterThanOrEqual(0);

  // Six requests from the same visitor: the sixth is refused.
  for (let i = 0; i < 4; i += 1) {
    await request.post("/api/public/fill-form", {
      headers,
      multipart: {
        file: { name: "x.png", mimeType: "image/png", buffer },
        profile: JSON.stringify({ ...PROFILE, references: [] }),
      },
    });
  }
  const limited = await request.post("/api/public/fill-form", {
    headers,
    multipart: {
      file: { name: "x.png", mimeType: "image/png", buffer },
      profile: JSON.stringify({ ...PROFILE, references: [] }),
    },
  });
  expect(limited.status()).toBe(429);
});

test("public free email: rejects bad input and stays in demo mode", async ({ request }) => {
  const headers = { "user-agent": `PostAI-Guest-Mail-${randomUUID()}` };
  const invalid = await request.post("/api/public/send-email", {
    headers,
    data: { to: "nope", subject: "x", text: "y", pdfBase64: "aGVsbG8=", filename: "x.pdf" },
  });
  expect(invalid.status()).toBe(422);

  const notPdf = await request.post("/api/public/send-email", {
    headers,
    data: { to: "vermieter@beispiel.de", subject: "x", text: "y", pdfBase64: Buffer.from("hello").toString("base64"), filename: "x.pdf" },
  });
  expect(notPdf.status()).toBe(422);

  const payload = {
    to: "vermieter@beispiel.de",
    subject: "Mieterselbstauskunft",
    text: "Anbei",
    pdfBase64: Buffer.from(`%PDF-1.4\n${"0".repeat(160)}`).toString("base64"),
    filename: "formulier.pdf",
    senderName: "Jan de Vries",
  };

  const ok = await request.post("/api/public/send-email", {
    headers,
    data: payload,
  });
  expect(ok.status()).toBe(200);
  expect((await ok.json()).demo).toBe(true);

  // The single free trial e-mail per visitor is now used up: the second send is
  // refused with the guest quota payload instead of going out.
  const second = await request.post("/api/public/send-email", {
    headers,
    data: payload,
  });
  expect(second.status()).toBe(402);
  const quotaBody = await second.json();
  expect(quotaBody.error).toBe("guest_email_quota_exceeded");
  expect(quotaBody.quotaExceeded).toBe(true);
  expect(quotaBody.freeEmailsMax).toBe(1);

  // The quota is per visitor: another visitor still gets their free trial e-mail.
  const otherVisitor = await request.post("/api/public/send-email", {
    headers: { "user-agent": `PostAI-Guest-Mail-${randomUUID()}` },
    data: payload,
  });
  expect(otherVisitor.status()).toBe(200);
  expect((await otherVisitor.json()).demo).toBe(true);
});

test("public /gratis page works fully without signing in", async ({ page }) => {
  await page.goto("/gratis");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Formulierfoto");
  await page.locator("#guest-name").fill("Jan de Vries");
  await page.locator("#guest-street").fill("Lindenstraße 14");
  await page.locator("#guest-postal").fill("52064");
  await page.locator("#guest-city").fill("Aachen");
  await page.getByRole("button", { name: "Mieterselbstauskunft (DE)" }).click();
  await page.getByRole("button", { name: "Formulier uitlezen" }).click();
  await expect(page.locator("#print-area")).toContainText("Mieterselbstauskunft");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Genereer Print-klare PDF" }).click();
  const pdf = await readFile(await (await download).path());
  expect(pdf.subarray(0, 4).toString()).toBe("%PDF");

  await page.getByRole("button", { name: "Gratis per e-mail" }).click();
  await page.locator("#mail-to").fill("vermieter@beispiel.de");
  await page.getByRole("button", { name: "E-mail versturen" }).click();
  await expect(page.getByText("Demo: e-mail niet echt verzonden")).toBeVisible();

  // Still a guest: the account CTA is offered instead of a postal checkout.
  await expect(page.getByRole("link", { name: "Gratis account aanmaken" })).toBeVisible();
});

test("guest can pick a built-in form without uploading a photo", async ({ page }) => {
  await page.goto("/gratis");
  await page.locator("#guest-name").fill("Jan de Vries");
  await page.locator("#guest-street").fill("Lindenstraße 14");
  await page.locator("#guest-postal").fill("52064");
  await page.locator("#guest-city").fill("Aachen");
  await page.getByRole("button", { name: "Autoschade melden" }).click();
  await expect(page.locator("#print-area")).toContainText("Schadenmeldung");
  await expect(page.locator("#print-area")).toContainText("Jan de Vries");
  await expect(page.locator("#print-area")).toContainText("Lindenstraße 14");

  // Switching templates replaces the rows instead of appending them.
  await page.getByRole("button", { name: "Nieuw formulier" }).click();
  await page.getByRole("button", { name: "Huurdersverklaring" }).click();
  await expect(page.locator("#print-area")).toContainText("Huurdersverklaring");
  await expect(page.locator("#print-area")).not.toContainText("Schadenmeldung");
});

test("free email also works for a regular letter in the dashboard", async ({ page }) => {
  await page.goto("/login?next=/brieven");
  await page.getByRole("button", { name: "Probeer de demo" }).click();
  await page.waitForURL("**/brieven", { timeout: 15000 });
  await page.locator("tbody tr").first().getByRole("link").first().click();
  await page.locator("#print-area").waitFor({ timeout: 20000 });
  await page.getByRole("button", { name: "Gratis per e-mail" }).click();
  await page.locator("#mail-subject").waitFor();
  await expect(page.locator("#mail-subject")).not.toHaveValue("");
  await page.locator("#mail-to").fill("empfaenger@beispiel.de");
  await page.getByRole("button", { name: "E-mail versturen" }).click();
  await expect(page.getByText("Demo: e-mail niet echt verzonden")).toBeVisible();
});

test("dashboard form filler can start from a built-in form and send it by post", async ({ page }) => {
  await page.goto("/login?next=/generator%3Fmode%3Dform");
  await page.getByRole("button", { name: "Probeer de demo" }).click();
  await page.waitForURL("**/generator**", { timeout: 20000 });
  await page.getByRole("tab", { name: "Formulier invullen" }).click();
  await page.getByRole("button", { name: "Autoschade melden" }).click();
  await expect(page.locator("#print-area")).toContainText("Schadenmeldung");
  await expect(page.locator("#print-area")).toContainText("Jan de Vries");

  // Wizard navigation: back to the upload view and forward to the review again.
  await page.getByRole("button", { name: "Terug", exact: true }).click();
  await page.getByRole("button", { name: "Volgende: resultaat controleren", exact: true }).click();
  await expect(page.locator("#print-area")).toContainText("Schadenmeldung");

  // Fill the recipient through the compact single-field address editor, then continue
  // to the paid postal checkout.
  const editRecipient = page.locator("#form-recipient-edit");
  if (await editRecipient.count()) {
    await editRecipient.click();
    await page
      .locator("#form-recipient-input")
      .fill("HUK-Coburg Versicherung\nBahnhofstraße 1\n52064 Aachen");
    await page.locator("#form-recipient-save").click();
    await expect(page.locator("#form-recipient-display")).toContainText("52064 Aachen");
  }
  await page.getByRole("button", { name: "Per post versturen" }).click();
  await expect(page).toHaveURL(/\/checkout/);
  await expect(page.getByText("Aangetekend", { exact: false }).first()).toBeVisible();
});

test("profile offers AVG export and a guarded delete for real accounts", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Probeer de demo" }).click();
  await page.waitForURL("**/dashboard", { timeout: 20000 });
  await page.goto("/profiel");
  await expect(page.getByRole("heading", { name: "Mijn gegevens downloaden (AVG/DSGVO)" })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download mijn data" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/postai-export-.*\.json/);
  // The shared demo account is protected.
  await expect(page.getByText("Het demo-account is beschermd")).toBeVisible();
});
