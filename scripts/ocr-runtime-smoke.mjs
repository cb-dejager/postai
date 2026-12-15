import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { createWorker } from "tesseract.js";

const packageRequire = createRequire(`${process.cwd()}/package.json`);
const languageDirectory = mkdtempSync(join(tmpdir(), "postai-ocr-smoke-"));
let worker;

try {
  for (const code of ["nld", "deu"]) {
    const packagePath = packageRequire.resolve(`@tesseract.js-data/${code}`);
    const source = join(dirname(packagePath), "4.0.0_best_int", `${code}.traineddata.gz`);
    writeFileSync(join(languageDirectory, `${code}.traineddata.gz`), readFileSync(source));
  }

  worker = await createWorker("nld+deu", undefined, {
    langPath: languageDirectory,
    gzip: true,
    cacheMethod: "none",
  });
  const canvas = createCanvas(1300, 220);
  const context = canvas.getContext("2d");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "black";
  context.font = "bold 48px Arial";
  context.fillText("Lokale OCR werkt betrouwbaar.", 30, 115);
  const { data } = await worker.recognize(canvas.toBuffer("image/png"));
  assert.ok(data.text.trim().length >= 10, "OCR worker did not return readable text");
} finally {
  try {
    if (worker) await worker.terminate();
  } finally {
    rmSync(languageDirectory, { recursive: true, force: true });
  }
}

console.log("Standalone Dutch/German OCR runtime smoke test passed.");
