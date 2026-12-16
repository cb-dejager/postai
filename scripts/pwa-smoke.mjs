import assert from "node:assert/strict";
import { chromium, devices } from "@playwright/test";

const baseUrl = new URL(process.env.PWA_BASE_URL ?? "http://127.0.0.1:3000");
const failures = [];
const browser = await chromium.launch({ headless: true });

try {
  const context = await browser.newContext({ serviceWorkers: "allow" });
  const page = await context.newPage();
  page.on("pageerror", (error) => failures.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`console error: ${message.text()}`);
  });

  const manifestResponse = await context.request.get(new URL("/manifest.webmanifest", baseUrl).href);
  assert.equal(manifestResponse.status(), 200, "manifest should load");
  const manifest = await manifestResponse.json();
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.scope, "/");
  assert.ok(manifest.icons.some((icon) => icon.purpose === "maskable"));
  for (const icon of manifest.icons) {
    const response = await context.request.get(new URL(icon.src, baseUrl).href);
    assert.equal(response.status(), 200, `${icon.src} should load`);
  }

  const swResponse = await context.request.get(new URL("/sw.js", baseUrl).href);
  assert.equal(swResponse.status(), 200, "service worker script should load");
  const offlineResponse = await context.request.get(new URL("/offline.html", baseUrl).href);
  assert.equal(offlineResponse.status(), 200, "offline fallback should load");

  const homeResponse = await page.goto(baseUrl.href, { waitUntil: "networkidle" });
  assert.equal(homeResponse?.status(), 200, "homepage should load");
  const pageMetadata = await page.locator("head").innerHTML();
  assert.match(pageMetadata, /rel="manifest"/i, "homepage should advertise its web manifest");
  assert.match(pageMetadata, /apple-mobile-web-app-capable/i, "iOS web-app metadata should be present");
  assert.match(pageMetadata, /apple-touch-icon/i, "iOS home-screen icon should be present");
  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.getRegistration("/");
    return registration?.active?.state === "activated" && Boolean(navigator.serviceWorker.controller);
  }, { timeout: 15_000 });

  // A second navigation is controlled by the activated worker and fills the static cache.
  await page.reload({ waitUntil: "networkidle" });
  const cacheSnapshot = await page.evaluate(async () => {
    const result = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) result.push({ name, path: new URL(request.url).pathname });
    }
    return result;
  });
  assert.ok(cacheSnapshot.some((entry) => entry.path.startsWith("/_next/static/")), "fingerprinted app assets should be cached");
  assert.ok(cacheSnapshot.some((entry) => entry.path === "/offline.html"), "offline fallback should be precached");
  assert.ok(cacheSnapshot.some((entry) => entry.path === "/logo/collabrains-logo.png"), "offline page logo should be precached");
  assert.ok(cacheSnapshot.some((entry) => entry.path.startsWith("/images/")), "public site images should be cached after the controlled reload");
  assert.ok(cacheSnapshot.every((entry) => entry.path === "/offline.html" || entry.path.startsWith("/_next/static/") || entry.path.startsWith("/logo/") || entry.path.startsWith("/images/")), "only static public assets may be cached");

  await context.setOffline(true);
  await page.waitForFunction(() => document.body.innerText.includes("Je bent offline") || document.body.innerText.includes("Sie sind offline"), { timeout: 5_000 });
  const offlineRouteResponse = await page.goto(new URL("/dashboard", baseUrl).href, { waitUntil: "domcontentloaded" });
  assert.equal(offlineRouteResponse?.status(), 200, "offline fallback navigation should be served");
  const offlineText = await page.locator("body").innerText();
  assert.match(offlineText, /Je bent offline|Sie sind offline/);
  assert.match(offlineText, /persoonlijke gegevens worden niet offline opgeslagen|persönlichen Daten werden nicht offline gespeichert/);

  await context.setOffline(false);
  const recovered = await page.goto(baseUrl.href, { waitUntil: "networkidle" });
  assert.equal(recovered?.status(), 200, "app should recover after connectivity returns");
  await page.waitForFunction(() => !document.body.innerText.includes("Je bent offline") && !document.body.innerText.includes("Sie sind offline"));

  const releaseState = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration("/");
    await registration?.update();
    return {
      scope: registration?.scope,
      active: registration?.active?.state,
      controller: navigator.serviceWorker.controller?.state,
      displayMode: matchMedia("(display-mode: standalone)").matches ? "standalone" : "browser",
      cacheNames: await caches.keys(),
    };
  });
  assert.equal(releaseState.active, "activated");
  assert.equal(releaseState.controller, "activated");

  // Exercise an Android-sized browser viewport. This is emulation only, not an
  // assertion that Chrome's native install prompt or a physical device was tested.
  const mobileContext = await browser.newContext({ ...devices["Pixel 7"], serviceWorkers: "allow" });
  const mobilePage = await mobileContext.newPage();
  mobilePage.on("pageerror", (error) => failures.push(`mobile page error: ${error.message}`));
  mobilePage.on("console", (message) => {
    if (message.type() === "error") failures.push(`mobile console error: ${message.text()}`);
  });
  const mobileResponse = await mobilePage.goto(baseUrl.href, { waitUntil: "networkidle" });
  assert.equal(mobileResponse?.status(), 200, "Android-sized homepage should load");
  await mobilePage.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.getRegistration("/");
    return registration?.active?.state === "activated" && Boolean(navigator.serviceWorker.controller);
  }, { timeout: 15_000 });
  const mobileLayout = await mobilePage.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    serviceWorker: navigator.serviceWorker.controller?.state,
  }));
  assert.ok(mobileLayout.scrollWidth <= mobileLayout.width + 1, "mobile page should not overflow horizontally");
  await mobileContext.setOffline(true);
  await mobilePage.waitForFunction(() => document.body.innerText.includes("Je bent offline") || document.body.innerText.includes("Sie sind offline"), { timeout: 5_000 });
  await mobileContext.close();
  assert.deepEqual(failures, [], `unexpected browser errors: ${failures.join("; ")}`);

  console.log(JSON.stringify({
    result: "PASS",
    browser: "Chromium desktop emulation",
    manifest: { display: manifest.display, icons: manifest.icons.length },
    serviceWorker: releaseState,
    cachedAssetCount: cacheSnapshot.length,
    mobileEmulation: mobileLayout,
    offlineFallback: "served without caching personalized HTML",
    onlineRecovery: "passed",
    browserErrors: failures,
  }, null, 2));
  await context.close();
} finally {
  await browser.close();
}
