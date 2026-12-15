import assert from "node:assert/strict";
import { test } from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { jsPDF } from "jspdf";
import {
  extractOllamaDocumentText,
  OllamaDocumentError,
  testOllamaConnection,
} from "../src/lib/ollama";

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("Ollama text check verifies an existing model and never pulls one", async () => {
  const oldUrl = process.env.OLLAMA_BASE_URL;
  const oldFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string; body?: Record<string, unknown> }> = [];
  process.env.OLLAMA_BASE_URL = "http://ollama:11434";
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) as Record<string, unknown> : undefined;
    calls.push({ url, method, body });
    if (url.endsWith("/api/tags")) return response({ models: [{ name: "text:small" }] });
    if (url.endsWith("/api/chat")) return response({ message: { content: "{\"status\":\"ok\"}" } });
    return response({}, 404);
  }) as typeof fetch;

  try {
    const result = await testOllamaConnection("text:small");
    assert.deepEqual(result, { success: true, message: "Ollama en model text:small zijn bereikbaar; de tekst- en JSON-test is geslaagd." });
    assert.deepEqual(calls.map((call) => call.url), [
      "http://ollama:11434/api/tags",
      "http://ollama:11434/api/chat",
    ]);
    assert.equal(calls[1]?.body?.keep_alive, 0);
    assert.equal(calls[1]?.body?.model, "text:small");
    const messages = calls[1]?.body?.messages as Array<Record<string, unknown>>;
    assert.equal(messages?.[1]?.content, 'Reply with status "ok" to confirm that you can process text and structured JSON.');
    assert.ok(!("images" in (messages?.[1] ?? {})));
    assert.ok(!calls.some((call) => call.url.endsWith("/api/pull")));
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUrl === undefined) delete process.env.OLLAMA_BASE_URL;
    else process.env.OLLAMA_BASE_URL = oldUrl;
  }
});

test("Ollama test fails closed when the configured model is not already present", async () => {
  const oldUrl = process.env.OLLAMA_BASE_URL;
  const oldFetch = globalThis.fetch;
  const paths: string[] = [];
  process.env.OLLAMA_BASE_URL = "http://ollama:11434";
  globalThis.fetch = (async (input: URL | RequestInfo) => {
    paths.push(String(input));
    return response({ models: [] });
  }) as typeof fetch;
  try {
    const result = await testOllamaConnection("missing:small");
    assert.equal(result.success, false);
    assert.match(result.message, /niet geïnstalleerd/);
    assert.deepEqual(paths, ["http://ollama:11434/api/tags"]);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUrl === undefined) delete process.env.OLLAMA_BASE_URL;
    else process.env.OLLAMA_BASE_URL = oldUrl;
  }
});

test("OCR extracts text from PDF pages and rejects PDFs over the page limit", async () => {
  const pdf = new jsPDF();
  pdf.setFontSize(24);
  pdf.text("PostAI OCR test document", 20, 30);
  const buffer = Buffer.from(pdf.output("arraybuffer"));
  const text = await extractOllamaDocumentText({ buffer, mimeType: "application/pdf" });
  assert.match(text, /OCR test document/);

  const tooManyPages = new jsPDF();
  for (let page = 1; page < 5; page += 1) tooManyPages.addPage();
  await assert.rejects(
    extractOllamaDocumentText({ buffer: Buffer.from(tooManyPages.output("arraybuffer")), mimeType: "application/pdf" }),
    (error: unknown) => error instanceof OllamaDocumentError && error.code === "ollama_pdf_pages",
  );
});

test("OCR rejects blank images instead of passing empty text to the model", async () => {
  const image = createCanvas(800, 500);
  image.getContext("2d").fillRect(0, 0, image.width, image.height);
  await assert.rejects(
    extractOllamaDocumentText({ buffer: image.toBuffer("image/png"), mimeType: "image/png" }),
    (error: unknown) => error instanceof OllamaDocumentError && error.code === "ollama_ocr_failed",
  );
});
