/* PostAI PWA: cache fingerprinted app assets, fixed public images/icons, and a data-free offline page. */
const CACHE_PREFIX = "postai-static-";
const CACHE_NAME = `${CACHE_PREFIX}v4`;
const OFFLINE_URL = "/offline.html";
const OFFLINE_LOGO = "/logo/collabrains-logo.png";
const MAX_STATIC_ENTRIES = 100;
const STATIC_PATH = /^\/_next\/static\/(?!development\/|webpack\/)/;
const ICON_PATH = /^\/logo\/(?:icons\/)?[a-z0-9-]+\.png$/i;
// Only committed public image files are in /images/; dynamic/private data lives under /api/ and is never handled here.
const IMAGE_PATH = /^\/images\/[a-z0-9._-]+\.(?:png|jpe?g|webp|avif|gif)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.add(new Request(OFFLINE_URL, { cache: "reload" }));
    // The offline page shows the logo; precache it so it renders without a network.
    try {
      await cache.add(new Request(OFFLINE_LOGO, { cache: "reload" }));
    } catch {
      // Never let a missing image break the service worker install.
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
        .map((name) => caches.delete(name)),
    );
    await self.clients.claim();
  })());
});

async function storeStaticAsset(cache, request, response) {
  if (!response.ok || response.type !== "basic") return;
  const cacheControl = response.headers.get("cache-control") || "";
  if (/\b(private|no-store)\b/i.test(cacheControl)) return;
  const contentType = response.headers.get("content-type") || "";
  if (!/^(text\/css|text\/javascript|application\/javascript|font\/|image\/)/i.test(contentType)) return;

  await cache.put(request, response.clone());
  const requests = await cache.keys();
  const assetRequests = requests.filter((item) => {
    const path = new URL(item.url).pathname;
    return STATIC_PATH.test(path) || ICON_PATH.test(path) || IMAGE_PATH.test(path);
  });
  await Promise.all(assetRequests.slice(0, Math.max(0, assetRequests.length - MAX_STATIC_ENTRIES)).map((item) => cache.delete(item)));
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.headers.has("authorization")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(OFFLINE_URL)) || new Response("Offline", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
        });
      }),
    );
    return;
  }

  const isStaticAsset = STATIC_PATH.test(url.pathname) || ICON_PATH.test(url.pathname) || IMAGE_PATH.test(url.pathname);
  if (!isStaticAsset) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    await storeStaticAsset(cache, request, response);
    return response;
  })());
});
