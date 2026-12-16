#!/usr/bin/env bash
# Synthetic one-page NL/DE OCR smoke test from the live PostAI web container.
# It sends no customer data and calls Stirling directly; it does not invoke an
# AI provider, alter Compose, restart services, or inspect container env values.
set -Eeuo pipefail

readonly EXPECTED_HOST="cbhq002"

if [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  cat <<'HELP'
Usage: bash scripts/stirling-pdf-live-smoke.sh

Run on CBHQ002 after an approved deployment of the PostAI Compose change. The
script requires one healthy PostAI web container and one healthy Stirling-PDF
container in the same Compose project and on a shared private Docker network.
It generates a synthetic Dutch/German PNG in memory, converts it to PDF and OCRs
it through Stirling from the PostAI web container, then checks the searchable
PDF text layer. It does not send a request to OpenAI/Ollama or touch user data.

No container, network, firewall, or application setting is changed. If any
precondition fails, the script stops and reports the missing condition.
HELP
  exit 0
fi

fail() { printf 'STOP: %s\n' "$*" >&2; exit 2; }
host_short="$(hostname -s 2>/dev/null || hostname)"
[[ "${host_short,,}" == "$EXPECTED_HOST" ]] || fail "Run only on CBHQ002; detected '$host_short'."
if (( EUID != 0 )); then
  command -v sudo >/dev/null 2>&1 || fail "Docker inspection needs sudo, but sudo is unavailable."
  exec sudo -- bash "$0" "$@"
fi
command -v docker >/dev/null 2>&1 || fail "Docker CLI not found."
docker info >/dev/null 2>&1 || fail "Docker daemon is not accessible."

mapfile -t web_ids < <(docker ps -q --filter 'label=com.docker.compose.service=web')
web_matches=()
for id in "${web_ids[@]}"; do
  info="$(docker inspect --format '{{.Name}}|{{index .Config.Labels "com.docker.compose.project"}}|{{index .Config.Labels "com.docker.compose.service"}}' "$id" 2>/dev/null || true)"
  IFS='|' read -r name project service <<< "$info"
  if [[ "${service:-}" == "web" && ( "${project,,}" == *postai* || "${name,,}" == *postai* ) ]]; then
    web_matches+=("$id|$name|$project")
  fi
done
(( ${#web_matches[@]} == 1 )) || fail "Expected exactly one running PostAI web container; found ${#web_matches[@]}. No services were changed."
IFS='|' read -r web_id web_name project <<< "${web_matches[0]}"

mapfile -t stirling_ids < <(docker ps -q --filter 'label=com.docker.compose.service=stirling-pdf')
stirling_matches=()
for id in "${stirling_ids[@]}"; do
  info="$(docker inspect --format '{{.Name}}|{{index .Config.Labels "com.docker.compose.project"}}|{{index .Config.Labels "com.docker.compose.service"}}|{{if .State.Health}}{{.State.Health.Status}}{{else}}no-healthcheck{{end}}' "$id" 2>/dev/null || true)"
  IFS='|' read -r name stirling_project service health <<< "$info"
  if [[ "${service:-}" == "stirling-pdf" && "$stirling_project" == "$project" ]]; then
    [[ "$health" == "healthy" ]] || fail "Stirling container $name is '$health', not healthy. No changes were made."
    stirling_matches+=("$id|$name")
  fi
done
(( ${#stirling_matches[@]} == 1 )) || fail "Expected exactly one healthy Stirling container in project '$project'; found ${#stirling_matches[@]}. No services were changed."
IFS='|' read -r stirling_id stirling_name <<< "${stirling_matches[0]}"

web_networks="$(docker inspect --format '{{range $name,$v := .NetworkSettings.Networks}}{{$name}} {{end}}' "$web_id")"
stirling_networks="$(docker inspect --format '{{range $name,$v := .NetworkSettings.Networks}}{{$name}} {{end}}' "$stirling_id")"
shared_network=""
for network in $web_networks; do
  if [[ " $stirling_networks " == *" $network "* ]]; then shared_network="$network"; break; fi
done
[[ -n "$shared_network" ]] || fail "PostAI and Stirling have no shared Docker network. No networks were changed."

printf 'host=%s\npostai_web=%s\nstirling=%s\nshared_network=%s\n' \
  "$host_short" "$web_name" "$stirling_name" "$shared_network"
echo 'Running synthetic NL/DE image-to-PDF + OCR test from the PostAI container (no AI provider call)...'

read -r -d '' SMOKE_JS <<'NODE' || true
const fail = message => { console.error(`FAIL: ${message}`); process.exitCode = 1; };
const baseValue = process.env.STIRLING_PDF_BASE_URL?.trim();
if (!baseValue) { fail("STIRLING_PDF_BASE_URL is unset in the PostAI web container"); process.exit(); }
let base;
try {
  base = new URL(baseValue);
  if (base.protocol !== "http:" || base.hostname !== "stirling-pdf" || base.port !== "8080" || base.pathname !== "/" || base.username || base.password || base.search || base.hash) {
    throw new Error("unexpected endpoint");
  }
} catch {
  fail("configured Stirling URL is not the private Compose endpoint http://stirling-pdf:8080");
  process.exit();
}
const timeout = 120_000;
async function pdfFrom(response, label) {
  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    throw new Error(`${label} returned HTTP ${response.status}: ${detail.slice(0, 200)}`);
  }
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > 16 * 1024 * 1024) throw new Error(`${label} output exceeded 16 MiB`);
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 16 * 1024 * 1024) {
        await reader.cancel();
        throw new Error(`${label} output exceeded 16 MiB`);
      }
      chunks.push(Buffer.from(value));
    }
  } finally { reader.releaseLock(); }
  const result = Buffer.concat(chunks, length);
  if (result.subarray(0, 5).toString("ascii") !== "%PDF-") throw new Error(`${label} did not return a PDF`);
  return result;
}
async function main() {
  const { createCanvas, GlobalFonts } = await import("@napi-rs/canvas");
  const { readdir } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const mediaDirectory = join(process.cwd(), ".next/static/media");
  const bundledFont = (await readdir(mediaDirectory)).find((file) =>
    file.startsWith("manrope-latin-wght-normal.") && file.endsWith(".woff2"),
  );
  if (!bundledFont) throw new Error("bundled Manrope font is missing; cannot create readable synthetic OCR input");
  if (!GlobalFonts.registerFromPath(join(mediaDirectory, bundledFont), "PostAI OCR Smoke")) {
    throw new Error("could not register bundled Manrope font for synthetic OCR input");
  }

  const canvas = createCanvas(1800, 520);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  ctx.font = 'bold 58px "PostAI OCR Smoke"';
  ctx.fillText("Reageer uiterlijk op 15 mei 2027.", 65, 190);
  ctx.fillText("Antwort bis 15. Mai 2027.", 65, 350);
  const png = canvas.toBuffer("image/png");

  const imageForm = new FormData();
  imageForm.append("fileInput", new Blob([new Uint8Array(png)], { type: "image/png" }), "postai-synthetic-nl-de.png");
  imageForm.append("fitOption", "maintainAspectRatio");
  imageForm.append("autoRotate", "true");
  const converted = await pdfFrom(await fetch(new URL("/api/v1/convert/img/pdf", base), {
    method: "POST", body: imageForm, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(timeout),
  }), "image-to-PDF");

  const ocrForm = new FormData();
  ocrForm.append("fileInput", new Blob([new Uint8Array(converted)], { type: "application/pdf" }), "postai-synthetic-nl-de.pdf");
  for (const language of ["nld", "deu"]) ocrForm.append("languages", language);
  ocrForm.append("sidecar", "false");
  ocrForm.append("deskew", "true");
  ocrForm.append("rotatePages", "true");
  ocrForm.append("ocrType", "skip-text");
  ocrForm.append("ocrRenderType", "sandwich");
  const ocrPdf = await pdfFrom(await fetch(new URL("/api/v1/misc/ocr-pdf", base), {
    method: "POST", body: ocrForm, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(timeout),
  }), "OCR");

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { createRequire } = await import("node:module");
  const { pathToFileURL } = await import("node:url");
  const appRequire = createRequire(`${process.cwd()}/package.json`);
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(
    appRequire.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs"),
  ).href;
  const task = pdfjs.getDocument({ data: new Uint8Array(ocrPdf), useSystemFonts: true });
  const doc = await task.promise;
  let text = "";
  try {
    if (doc.numPages !== 1) throw new Error(`expected 1 page, got ${doc.numPages}`);
    const page = await doc.getPage(1);
    const content = await page.getTextContent();
    text = content.items.map(item => typeof item.str === "string" ? item.str : "").join(" ");
    page.cleanup();
  } finally { await task.destroy(); }

  const checks = [
    ["Dutch word", /\bReageer\b/i],
    ["Dutch date", /\b15\s+mei\s+2027\b/i],
    ["German word", /\bAntwort\b/i],
    ["German date", /\b15\.?\s+Mai\s+2027\b/i],
  ];
  const missing = checks.filter(([, pattern]) => !pattern.test(text)).map(([label]) => label);
  if (missing.length) {
    throw new Error(`OCR did not recognize: ${missing.join(", ")}; extracted text=${JSON.stringify(text)}`);
  }
  console.log("PASS: synthetic Dutch and German text survived conversion and Stirling OCR.");
  console.log(`PASS: one-page searchable PDF returned (${ocrPdf.length} bytes); no AI provider was called.`);
}
main().catch(error => fail(error?.message ?? "unknown smoke-test failure"));
NODE

docker exec "$web_id" node --input-type=module -e "$SMOKE_JS"
