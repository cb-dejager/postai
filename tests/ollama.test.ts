import assert from "node:assert/strict";
import { test } from "node:test";
import { jsPDF } from "jspdf";
import { OllamaDocumentError, prepareOllamaDocument, testOllamaConnection } from "../src/lib/ollama";

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("Ollama vision check verifies an existing model and never pulls one", async () => {
  const oldUrl = process.env.OLLAMA_BASE_URL;
  const oldFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string; body?: Record<string, unknown> }> = [];
  process.env.OLLAMA_BASE_URL = "http://ollama:11434";
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) as Record<string, unknown> : undefined;
    calls.push({ url, method, body });
    if (url.endsWith("/api/tags")) return response({ models: [{ name: "vision:small" }] });
    if (url.endsWith("/api/chat")) return response({ message: { content: "{\"color\":\"green\"}" } });
    return response({}, 404);
  }) as typeof fetch;

  try {
    const result = await testOllamaConnection("vision:small");
    assert.deepEqual(result, { success: true, message: "Ollama en model vision:small zijn bereikbaar; de vision- en JSON-test is geslaagd." });
    assert.deepEqual(calls.map((call) => call.url), [
      "http://ollama:11434/api/tags",
      "http://ollama:11434/api/chat",
    ]);
    assert.equal(calls[1]?.body?.keep_alive, 0);
    assert.equal(calls[1]?.body?.model, "vision:small");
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

test("PDF input is rendered to bounded JPEG pages for Ollama vision", async () => {
  const pdf = new jsPDF();
  pdf.text("Synthetic PostAI test page", 20, 20);
  const buffer = Buffer.from(pdf.output("arraybuffer"));
  const images = await prepareOllamaDocument({ buffer, mimeType: "application/pdf" });
  assert.equal(images.length, 1);
  assert.equal(images[0]?.subarray(0, 2).toString("hex"), "ffd8");
  assert.ok(images[0]!.length < 1_000_000);
});

test("Ollama rejects PDFs over the page limit instead of silently ignoring pages", async () => {
  const pdf = new jsPDF();
  for (let page = 1; page < 5; page += 1) pdf.addPage();
  const buffer = Buffer.from(pdf.output("arraybuffer"));
  await assert.rejects(
    prepareOllamaDocument({ buffer, mimeType: "application/pdf" }),
    (error: unknown) => error instanceof OllamaDocumentError && error.code === "ollama_pdf_pages",
  );
});
