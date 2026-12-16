import assert from "node:assert/strict";
import { test } from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { jsPDF } from "jspdf";
import {
  OllamaDocumentError,
  prepareDocumentWithStirling,
} from "../src/lib/ollama";

function makePdf(text: string): Buffer {
  const pdf = new jsPDF();
  pdf.setFontSize(12);
  pdf.text(text, 18, 30);
  return Buffer.from(pdf.output("arraybuffer"));
}

function pdfResponse(buffer: Buffer): Response {
  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: { "Content-Type": "application/pdf" },
  });
}

test("Stirling prepares PDFs over the private API with Dutch and German OCR", async () => {
  const oldUrl = process.env.STIRLING_PDF_BASE_URL;
  const oldFetch = globalThis.fetch;
  const calls: Array<{ url: string; form: FormData }> = [];
  const searchablePdf = makePdf("Reageer uiterlijk op 15 mei 2027. Antwort bis spätestens 15. Mai 2027.");
  process.env.STIRLING_PDF_BASE_URL = "http://stirling-pdf:8080";
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const form = init?.body as FormData;
    const url = String(input);
    calls.push({ url, form });
    assert.equal(init?.method, "POST");
    assert.equal(init?.cache, "no-store");
    assert.equal(init?.redirect, "error");
    return pdfResponse(searchablePdf);
  }) as typeof fetch;

  try {
    const sourcePdf = makePdf("Scanned public notice source.");
    const prepared = await prepareDocumentWithStirling({
      buffer: sourcePdf,
      mimeType: "application/pdf",
      fileName: "sample-notice.pdf",
    });

    assert.ok(prepared);
    assert.equal(prepared.mimeType, "application/pdf");
    assert.equal(prepared.fileName, "sample-notice.pdf");
    assert.match(prepared.text, /Reageer uiterlijk op 15 mei 2027/);
    assert.match(prepared.text, /Antwort bis spätestens 15\. Mai 2027/);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, "http://stirling-pdf:8080/api/v1/misc/ocr-pdf");
    const form = calls[0]!.form;
    assert.equal(form.getAll("languages").join(","), "nld,deu");
    assert.equal(form.get("sidecar"), "false");
    assert.equal(form.get("deskew"), "true");
    assert.equal(form.get("rotatePages"), "true");
    assert.equal(form.get("ocrType"), "skip-text");
    assert.equal(form.get("ocrRenderType"), "sandwich");
    const upload = form.get("fileInput");
    assert.ok(upload instanceof Blob);
    assert.equal((upload as File).name, "sample-notice.pdf");
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUrl === undefined) delete process.env.STIRLING_PDF_BASE_URL;
    else process.env.STIRLING_PDF_BASE_URL = oldUrl;
  }
});

test("Stirling converts image uploads to PDF before OCR", async () => {
  const oldUrl = process.env.STIRLING_PDF_BASE_URL;
  const oldFetch = globalThis.fetch;
  const calls: string[] = [];
  const convertedPdf = makePdf("Image converted to a PDF.");
  const searchablePdf = makePdf("Document converted by Stirling for OCR processing.");
  process.env.STIRLING_PDF_BASE_URL = "http://stirling-pdf:8080";
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const url = String(input);
    calls.push(url);
    const form = init?.body as FormData;
    if (url.endsWith("/api/v1/convert/img/pdf")) {
      const upload = form.get("fileInput") as File;
      assert.equal(upload.name, "sample-scan.png");
      assert.equal(upload.type, "image/png");
      assert.equal(form.get("fitOption"), "maintainAspectRatio");
      assert.equal(form.get("autoRotate"), "true");
      return pdfResponse(convertedPdf);
    }
    if (url.endsWith("/api/v1/misc/ocr-pdf")) {
      assert.equal((form.get("fileInput") as File).type, "application/pdf");
      return pdfResponse(searchablePdf);
    }
    return new Response("", { status: 404 });
  }) as typeof fetch;

  try {
    const canvas = createCanvas(700, 350);
    const prepared = await prepareDocumentWithStirling({
      buffer: canvas.toBuffer("image/png"),
      mimeType: "image/png",
      fileName: "sample-scan.png",
    });
    assert.ok(prepared);
    assert.equal(prepared.fileName, "sample-scan.pdf");
    assert.match(prepared.text, /Document converted by Stirling/);
    assert.deepEqual(calls, [
      "http://stirling-pdf:8080/api/v1/convert/img/pdf",
      "http://stirling-pdf:8080/api/v1/misc/ocr-pdf",
    ]);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUrl === undefined) delete process.env.STIRLING_PDF_BASE_URL;
    else process.env.STIRLING_PDF_BASE_URL = oldUrl;
  }
});

test("Stirling refuses public targets, too many pages, and non-PDF responses", async () => {
  const oldUrl = process.env.STIRLING_PDF_BASE_URL;
  const oldFetch = globalThis.fetch;
  const pdf = makePdf("A source document with enough searchable text.");
  process.env.STIRLING_PDF_BASE_URL = "https://documents.example.test";
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response("unexpected");
  }) as typeof fetch;

  try {
    await assert.rejects(
      prepareDocumentWithStirling({ buffer: pdf, mimeType: "application/pdf" }),
      (error: unknown) => error instanceof OllamaDocumentError && error.code === "stirling_pdf_failed",
    );
    assert.equal(calls, 0, "a public configured endpoint must never receive a document");

    process.env.STIRLING_PDF_BASE_URL = "http://stirling-pdf:8080";
    const multiplePages = new jsPDF();
    multiplePages.text("Page one text for a page limit test.", 18, 30);
    multiplePages.addPage();
    multiplePages.text("Page two text for a page limit test.", 18, 30);
    await assert.rejects(
      prepareDocumentWithStirling({
        buffer: Buffer.from(multiplePages.output("arraybuffer")),
        mimeType: "application/pdf",
      }, 1),
      (error: unknown) => error instanceof OllamaDocumentError && error.code === "stirling_pdf_pages",
    );
    assert.equal(calls, 0, "page limits are checked before uploading the source document");

    globalThis.fetch = (async () => new Response("not a PDF", { status: 200 })) as typeof fetch;
    await assert.rejects(
      prepareDocumentWithStirling({ buffer: pdf, mimeType: "application/pdf" }),
      (error: unknown) => error instanceof OllamaDocumentError && error.code === "stirling_pdf_failed",
    );
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUrl === undefined) delete process.env.STIRLING_PDF_BASE_URL;
    else process.env.STIRLING_PDF_BASE_URL = oldUrl;
  }
});
