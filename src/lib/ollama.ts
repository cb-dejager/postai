import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { createWorker } from "tesseract.js";
import { z } from "zod";

const REQUEST_TIMEOUT_MS = 105_000;
const MAX_PDF_PAGES = 4;
const MAX_STIRLING_PDF_PAGES = 20;
const MAX_STIRLING_INPUT_BYTES = 10 * 1024 * 1024;
const MAX_STIRLING_OUTPUT_BYTES = 32 * 1024 * 1024;
const STIRLING_REQUEST_TIMEOUT_MS = 90_000;
const MAX_IMAGE_DIMENSION = 1800;
const MAX_RENDERED_BYTES = 8 * 1024 * 1024;
const MAX_OCR_CHARACTERS = 24_000;
const MIN_OCR_CHARACTERS = 20;
const packageRequire = createRequire(`${process.cwd()}/package.json`);

let inferenceActive = false;
let ocrActive = false;

export class OllamaBusyError extends Error {
  constructor() {
    super("Ollama is already processing another request");
    this.name = "OllamaBusyError";
  }
}

export class OllamaDocumentError extends Error {
  readonly code:
    | "ollama_pdf_pages"
    | "ollama_document_invalid"
    | "ollama_ocr_failed"
    | "stirling_pdf_pages"
    | "stirling_pdf_failed";

  constructor(code: OllamaDocumentError["code"]) {
    super(code);
    this.name = "OllamaDocumentError";
    this.code = code;
  }
}

function baseUrl(): URL {
  const raw = process.env.OLLAMA_BASE_URL?.trim() || "http://ollama:11434";
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Ollama server URL is invalid");
  }
  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    parsed.username || parsed.password || parsed.search || parsed.hash
  ) throw new Error("Ollama server URL is invalid");
  parsed.pathname = `${parsed.pathname.replace(/\/+$/, "")}/`;
  return parsed;
}

function endpoint(path: string): URL {
  const root = baseUrl();
  return new URL(path.replace(/^\//, ""), root);
}

export function ollamaConfigurationFingerprint(model: string): string {
  return createHash("sha256").update(`${baseUrl().toString()}\n${model}`).digest("hex");
}

async function getJson(url: URL, timeoutMs = 15_000): Promise<unknown> {
  const response = await fetch(url, {
    method: "GET",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error("Ollama endpoint returned an error");
  return response.json();
}

async function withInferenceLock<T>(fn: () => Promise<T>): Promise<T> {
  if (inferenceActive || ocrActive) throw new OllamaBusyError();
  inferenceActive = true;
  try {
    return await fn();
  } finally {
    inferenceActive = false;
  }
}

type PdfJsLegacy = typeof import("pdfjs-dist/legacy/build/pdf.mjs");

function configurePdfJsWorker(pdfjs: PdfJsLegacy): void {
  const workerPath = packageRequire.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
}

async function renderDocumentImages(document: {
  buffer: Buffer;
  mimeType: string;
}): Promise<Buffer[]> {
  try {
    if (document.mimeType === "application/pdf") {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      configurePdfJsWorker(pdfjs);
      const task = pdfjs.getDocument({
        data: new Uint8Array(document.buffer),
        useSystemFonts: true,
        maxImageSize: 4_000_000,
      });
      const pdf = await task.promise;
      try {
        if (pdf.numPages > MAX_PDF_PAGES) throw new OllamaDocumentError("ollama_pdf_pages");
        const images: Buffer[] = [];
        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          const initial = page.getViewport({ scale: 1 });
          const scale = Math.min(1.5, MAX_IMAGE_DIMENSION / Math.max(initial.width, initial.height));
          const viewport = page.getViewport({ scale });
          const canvas = createCanvas(Math.max(1, Math.ceil(viewport.width)), Math.max(1, Math.ceil(viewport.height)));
          const context = canvas.getContext("2d");
          await page.render({
            canvas: canvas as unknown as HTMLCanvasElement,
            canvasContext: context as unknown as CanvasRenderingContext2D,
            viewport,
          }).promise;
          images.push(canvas.toBuffer("image/jpeg", 78));
          page.cleanup();
        }
        if (!images.length || images.reduce((size, image) => size + image.length, 0) > MAX_RENDERED_BYTES) {
          throw new OllamaDocumentError("ollama_document_invalid");
        }
        return images;
      } finally {
        await task.destroy();
      }
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(document.mimeType)) {
      throw new OllamaDocumentError("ollama_document_invalid");
    }
    const source = await loadImage(document.buffer);
    if (!source.width || !source.height) throw new OllamaDocumentError("ollama_document_invalid");
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(source.width, source.height));
    const canvas = createCanvas(Math.max(1, Math.round(source.width * scale)), Math.max(1, Math.round(source.height * scale)));
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    const image = canvas.toBuffer("image/jpeg", 78);
    if (image.length > MAX_RENDERED_BYTES) throw new OllamaDocumentError("ollama_document_invalid");
    return [image];
  } catch (error) {
    if (error instanceof OllamaDocumentError) throw error;
    throw new OllamaDocumentError("ollama_document_invalid");
  }
}

function copyLanguageData(destination: string, code: "nld" | "deu"): void {
  const packagePath = code === "nld"
    ? packageRequire.resolve("@tesseract.js-data/nld")
    : packageRequire.resolve("@tesseract.js-data/deu");
  const dataPath = join(dirname(packagePath), "4.0.0_best_int", `${code}.traineddata.gz`);
  writeFileSync(join(destination, `${code}.traineddata.gz`), readFileSync(dataPath));
}

function stirlingBaseUrl(): URL | null {
  const raw = process.env.STIRLING_PDF_BASE_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    // Uploaded documents must never be sent to an arbitrary or public URL. Compose
    // gives only the web and Stirling containers access to this fixed private name.
    if (
      parsed.protocol !== "http:" ||
      parsed.hostname !== "stirling-pdf" ||
      parsed.port !== "8080" ||
      parsed.pathname !== "/" ||
      parsed.username || parsed.password || parsed.search || parsed.hash
    ) throw new Error("Invalid private Stirling URL");
    return parsed;
  } catch {
    throw new OllamaDocumentError("stirling_pdf_failed");
  }
}

function stirlingEndpoint(base: URL, path: string): URL {
  return new URL(path.replace(/^\/+/, ""), base);
}

function appendUpload(form: FormData, document: { buffer: Buffer; mimeType: string; fileName: string }): void {
  form.append("fileInput", new Blob([new Uint8Array(document.buffer)], { type: document.mimeType }), document.fileName);
}

async function postStirlingPdf(base: URL, path: string, form: FormData): Promise<Buffer> {
  try {
    const response = await fetch(stirlingEndpoint(base, path), {
      method: "POST",
      body: form,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(STIRLING_REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error("Stirling processing failed");
    const declaredSize = Number(response.headers.get("content-length") ?? 0);
    if (declaredSize > MAX_STIRLING_OUTPUT_BYTES || !response.body) {
      throw new Error("Stirling output too large or empty");
    }
    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let received = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > MAX_STIRLING_OUTPUT_BYTES) {
          await reader.cancel();
          throw new Error("Stirling output too large");
        }
        chunks.push(Buffer.from(value));
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = Buffer.concat(chunks, received);
    if (bytes.length < 5 || bytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
      throw new Error("Stirling returned an invalid PDF");
    }
    return bytes;
  } catch (error) {
    if (error instanceof OllamaDocumentError) throw error;
    throw new OllamaDocumentError("stirling_pdf_failed");
  }
}

async function inspectStirlingPdf(buffer: Buffer, maxPages: number): Promise<string> {
  let task: ReturnType<typeof import("pdfjs-dist/legacy/build/pdf.mjs").getDocument> | undefined;
  try {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    configurePdfJsWorker(pdfjs);
    task = pdfjs.getDocument({ data: new Uint8Array(buffer), useSystemFonts: true });
    const pdf = await task.promise;
    if (!pdf.numPages || pdf.numPages > maxPages) {
      throw new OllamaDocumentError("stirling_pdf_pages");
    }
    const pages: string[] = [];
    let characterCount = 0;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => "str" in item && typeof item.str === "string" ? item.str : "")
        .join(" ")
        .trim();
      const remaining = MAX_OCR_CHARACTERS - characterCount;
      if (text && remaining > 0) {
        pages.push(text.slice(0, remaining));
        characterCount += Math.min(text.length, remaining);
      }
      page.cleanup();
    }
    const text = pages.join("\n\n").trim();
    if (text.replace(/\s/g, "").length < MIN_OCR_CHARACTERS) {
      throw new OllamaDocumentError("ollama_ocr_failed");
    }
    return text;
  } catch (error) {
    if (error instanceof OllamaDocumentError) throw error;
    throw new OllamaDocumentError("stirling_pdf_failed");
  } finally {
    await task?.destroy();
  }
}

async function prepareWithStirling(
  document: { buffer: Buffer; mimeType: string; fileName?: string },
  maxPages: number,
): Promise<{ buffer: Buffer; mimeType: "application/pdf"; fileName: string; text: string }> {
  const base = stirlingBaseUrl();
  if (!base) throw new OllamaDocumentError("stirling_pdf_failed");
  if (!document.buffer.length || document.buffer.length > MAX_STIRLING_INPUT_BYTES) {
    throw new OllamaDocumentError("ollama_document_invalid");
  }
  const rawFileName = document.fileName?.split(/[\\/]/).pop() || "document";
  const fileName = rawFileName.replace(/[\u0000-\u001f\u007f]/g, "_").slice(0, 120);
  const pdfFileName = document.mimeType === "application/pdf"
    ? (fileName.toLowerCase().endsWith(".pdf") ? fileName : `${fileName}.pdf`)
    : `${fileName.replace(/\.(jpe?g|png|webp)$/i, "") || "document"}.pdf`;
  let pdfBuffer: Buffer;
  if (document.mimeType === "application/pdf") {
    pdfBuffer = document.buffer;
    await inspectStirlingPdf(pdfBuffer, maxPages).catch((error) => {
      if (error instanceof OllamaDocumentError && error.code === "ollama_ocr_failed") return "";
      throw error;
    });
  } else if (["image/jpeg", "image/png", "image/webp"].includes(document.mimeType)) {
    const imageName = /\.(jpe?g|png|webp)$/i.test(fileName)
      ? fileName
      : `${fileName}.${document.mimeType === "image/jpeg" ? "jpg" : document.mimeType.slice(6)}`;
    const form = new FormData();
    appendUpload(form, { buffer: document.buffer, mimeType: document.mimeType, fileName: imageName });
    form.append("fitOption", "maintainAspectRatio");
    form.append("autoRotate", "true");
    pdfBuffer = await postStirlingPdf(base, "/api/v1/convert/img/pdf", form);
  } else {
    throw new OllamaDocumentError("ollama_document_invalid");
  }

  const pdfForm = new FormData();
  appendUpload(pdfForm, {
    buffer: pdfBuffer,
    mimeType: "application/pdf",
    fileName: pdfFileName,
  });
  for (const language of ["nld", "deu"]) pdfForm.append("languages", language);
  pdfForm.append("sidecar", "false");
  pdfForm.append("deskew", "true");
  pdfForm.append("rotatePages", "true");
  pdfForm.append("ocrType", "skip-text");
  pdfForm.append("ocrRenderType", "sandwich");
  const ocrPdf = await postStirlingPdf(base, "/api/v1/misc/ocr-pdf", pdfForm);
  const text = await inspectStirlingPdf(ocrPdf, maxPages);
  return {
    buffer: ocrPdf,
    mimeType: "application/pdf",
    fileName: pdfFileName,
    text,
  };
}

/**
 * Prepare a document through the private Compose-only Stirling service when configured.
 * An unset service keeps local development on PostAI's bundled OCR runtime.
 */
export async function prepareDocumentWithStirling(document: {
  buffer: Buffer;
  mimeType: string;
  fileName?: string;
}, maxPages = MAX_STIRLING_PDF_PAGES): Promise<{
  buffer: Buffer;
  mimeType: "application/pdf";
  fileName: string;
  text: string;
} | null> {
  if (!process.env.STIRLING_PDF_BASE_URL?.trim()) return null;
  if (inferenceActive || ocrActive) throw new OllamaBusyError();
  ocrActive = true;
  try {
    return await prepareWithStirling(document, maxPages);
  } finally {
    ocrActive = false;
  }
}

/**
 * OCR scanned PDFs and common image formats. Production Compose uses the private
 * Stirling service; the bundled local worker remains available when it is unset.
 */
export async function extractOllamaDocumentText(document: {
  buffer: Buffer;
  mimeType: string;
  fileName?: string;
}): Promise<string> {
  if (inferenceActive || ocrActive) throw new OllamaBusyError();
  ocrActive = true;
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let languageDirectory: string | undefined;
  try {
    if (process.env.STIRLING_PDF_BASE_URL?.trim()) {
      return (await prepareWithStirling(document, MAX_PDF_PAGES)).text;
    }
    const images = await renderDocumentImages(document);
    languageDirectory = mkdtempSync(join(tmpdir(), "postai-ocr-"));
    copyLanguageData(languageDirectory, "nld");
    copyLanguageData(languageDirectory, "deu");
    worker = await createWorker("nld+deu", undefined, {
      langPath: languageDirectory,
      gzip: true,
      cacheMethod: "none",
    });

    const pages: string[] = [];
    let characterCount = 0;
    for (const image of images) {
      const result = await worker.recognize(image);
      const text = result.data.text.trim();
      if (!text) continue;
      const remaining = MAX_OCR_CHARACTERS - characterCount;
      if (remaining <= 0) break;
      pages.push(text.slice(0, remaining));
      characterCount += Math.min(text.length, remaining);
    }

    const text = pages.join("\n\n").trim();
    if (text.replace(/\s/g, "").length < MIN_OCR_CHARACTERS) {
      throw new OllamaDocumentError("ollama_ocr_failed");
    }
    return text;
  } catch (error) {
    if (error instanceof OllamaDocumentError || error instanceof OllamaBusyError) throw error;
    throw new OllamaDocumentError("ollama_ocr_failed");
  } finally {
    try {
      if (worker) await worker.terminate();
    } finally {
      try {
        if (languageDirectory) rmSync(languageDirectory, { recursive: true, force: true });
      } finally {
        ocrActive = false;
      }
    }
  }
}

export async function ollamaStructured<T extends z.ZodType>(input: {
  model: string;
  system: string;
  prompt: string;
  schema: T;
  timeoutMs?: number;
}): Promise<z.infer<T>> {
  return withInferenceLock(async () => {
    const jsonSchema = z.toJSONSchema(input.schema);
    const response = await fetch(endpoint("api/chat"), {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(input.timeoutMs ?? REQUEST_TIMEOUT_MS),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: input.model,
        stream: false,
        keep_alive: 0,
        format: jsonSchema,
        messages: [
          { role: "system", content: `${input.system}\n\nReturn an object matching this JSON schema exactly: ${JSON.stringify(jsonSchema)}` },
          { role: "user", content: input.prompt },
        ],
        options: { temperature: 0.2, num_ctx: 4096, num_predict: 1800 },
      }),
    });
    if (!response.ok) throw new Error("Ollama inference request failed");
    const payload = await response.json() as { message?: { content?: unknown } };
    if (typeof payload.message?.content !== "string") throw new Error("Ollama returned no structured response");
    let json: unknown;
    try {
      json = JSON.parse(payload.message.content);
    } catch {
      throw new Error("Ollama returned invalid JSON");
    }
    return input.schema.parse(json);
  });
}

export async function testOllamaConnection(model: string): Promise<{ success: boolean; message: string }> {
  if (!model.trim()) return { success: false, message: "Vul eerst de Ollama-modeltag in." };
  try {
    const tags = await getJson(endpoint("api/tags")) as { models?: Array<{ name?: string }> };
    const modelExists = tags.models?.some((item) => item.name === model);
    if (!modelExists) return { success: false, message: `Model ${model} is niet geïnstalleerd in Ollama. Er wordt niets automatisch gedownload.` };

    const result = await ollamaStructured({
      model,
      system: "Return only the requested JSON object.",
      prompt: 'Reply with status "ok" to confirm that you can process text and structured JSON.',
      schema: z.object({ status: z.literal("ok") }),
      timeoutMs: 60_000,
    });
    if (result.status !== "ok") return { success: false, message: "Ollama reageerde, maar de tekst- en JSON-test gaf geen geldig resultaat." };
    return { success: true, message: `Ollama en model ${model} zijn bereikbaar; de tekst- en JSON-test is geslaagd.` };
  } catch {
    return { success: false, message: "Ollama-verbinding mislukt. Controleer de server-URL, het model en of de dienst bereikbaar is." };
  }
}
