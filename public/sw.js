/* NIK RACE offline shell.
 * Strategy: network-first for page loads (so a fresh deploy always wins when
 * online), cache fallback when the network is gone; cache-first for static
 * assets and web fonts. Bump CACHE_VERSION when shipping breaking changes.
 */
const CACHE_VERSION = "nik-race-v3-smooth";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(["./"]))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !key.startsWith(CACHE_VERSION)).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !isFont) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request, isFont ? RUNTIME_CACHE : SHELL_CACHE));
});

async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await withTimeout(fetch(request), 4500);
    if (response && response.status === 200) {
      cache.put(request, response.clone()).catch(() => undefined);
      cache.put("./", response.clone()).catch(() => undefined);
    }
    return response;
  } catch {
    const cached = (await cache.match(request)) || (await cache.match("./"));
    if (cached) return cached;
    return new Response(
      "<!doctype html><meta charset='utf-8'><title>NIK RACE</title><body style=\"background:#000;color:#fff;font-family:system-ui;display:grid;place-items:center;height:100vh;margin:0\"><p>You're offline and this page isn't cached yet.</p></body>",
      { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 200 }
    );
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) {
    fetch(request)
      .then((response) => {
        if (response && response.status === 200) cache.put(request, response.clone()).catch(() => undefined);
      })
      .catch(() => undefined);
    return cached;
  }
  try {
    const response = await fetch(request);
    if (response && response.status === 200) cache.put(request, response.clone()).catch(() => undefined);
    return response;
  } catch {
    return Response.error();
  }
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}
