import assert from "node:assert/strict";
import { test } from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { extractOllamaDocumentText } from "@/lib/ollama";

test("local OCR reads Dutch and German document text without a vision model", async () => {
  const canvas = createCanvas(1700, 340);
  const context = canvas.getContext("2d");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "black";
  context.font = "bold 46px Arial";
  context.fillText("Reageer uiterlijk op 15 mei 2027.", 40, 100);
  context.fillText("Antwort bis spätestens 15. Mai 2027.", 40, 200);

  const text = await extractOllamaDocumentText({
    buffer: canvas.toBuffer("image/png"),
    mimeType: "image/png",
  });

  assert.match(text, /Reageer uiterlijk op 15 mei 2027/);
  assert.match(text, /Antwort bis spätestens 15\. Mai 2027/);
});
