import { createHash } from "node:crypto";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { z } from "zod";

const REQUEST_TIMEOUT_MS = 105_000;
const MAX_PDF_PAGES = 4;
const MAX_IMAGE_DIMENSION = 1800;
const MAX_RENDERED_BYTES = 8 * 1024 * 1024;

let inferenceActive = false;

export class OllamaBusyError extends Error {
  constructor() {
    super("Ollama is already processing another request");
    this.name = "OllamaBusyError";
  }
}

export class OllamaDocumentError extends Error {
  readonly code: "ollama_pdf_pages" | "ollama_document_invalid";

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
  if (inferenceActive) throw new OllamaBusyError();
  inferenceActive = true;
  try {
    return await fn();
  } finally {
    inferenceActive = false;
  }
}

async function renderDocumentImages(document: {
  buffer: Buffer;
  mimeType: string;
}): Promise<Buffer[]> {
  try {
    if (document.mimeType === "application/pdf") {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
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

export async function ollamaStructured<T extends z.ZodType>(input: {
  model: string;
  system: string;
  prompt: string;
  schema: T;
  images?: Buffer[];
  timeoutMs?: number;
}): Promise<z.infer<T>> {
  return withInferenceLock(async () => {
    const images = input.images ?? [];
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
          { role: "user", content: input.prompt, ...(images.length ? { images: images.map((image) => image.toString("base64")) } : {}) },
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

export async function prepareOllamaDocument(document: {
  buffer: Buffer;
  mimeType: string;
}): Promise<Buffer[]> {
  return renderDocumentImages(document);
}

export async function testOllamaConnection(model: string): Promise<{ success: boolean; message: string }> {
  if (!model.trim()) return { success: false, message: "Vul eerst de Ollama-modeltag in." };
  try {
    const tags = await getJson(endpoint("api/tags")) as { models?: Array<{ name?: string }> };
    const modelExists = tags.models?.some((item) => item.name === model);
    if (!modelExists) return { success: false, message: `Model ${model} is niet geïnstalleerd in Ollama. Er wordt niets automatisch gedownload.` };

    const testImage = createCanvas(32, 32);
    const imageContext = testImage.getContext("2d");
    imageContext.fillStyle = "#00ff00";
    imageContext.fillRect(0, 0, 32, 32);
    const image = testImage.toBuffer("image/png");
    const result = await ollamaStructured({
      model,
      system: "Return only the requested JSON.",
      prompt: "The attached test image is a solid color. Identify its dominant color and return the exact color name.",
      images: [image],
      schema: z.object({ color: z.literal("green") }),
      timeoutMs: 60_000,
    });
    if (result.color !== "green") return { success: false, message: "Ollama reageerde, maar de vision-test gaf geen geldig resultaat." };
    return { success: true, message: `Ollama en model ${model} zijn bereikbaar; de vision- en JSON-test is geslaagd.` };
  } catch {
    return { success: false, message: "Ollama-verbinding mislukt. Controleer de server-URL, het model en of de dienst bereikbaar is." };
  }
}
