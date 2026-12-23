const version = "rg-public-4";
self.addEventListener("message", (event) => {
  if (event.data === "activate") event.waitUntil(self.skipWaiting());
});
const offline = "/offline.html";
const assets = [offline, "/icon-192.png", "/icon-512.png"];
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(
          assets.map((url) => new self.Request(url, { cache: "reload" })),
        ),
      ),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (/^rg-public-\d+$/.test(key) && key !== version)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const { request } = event,
    url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate")
    event.respondWith(
      fetch(request).catch(() => caches.match(offline, { cacheName: version })),
    );
  else if (!url.search && assets.includes(url.pathname))
    event.respondWith(
      caches
        .match(request, { cacheName: version })
        .then((hit) => hit || fetch(request)),
    );
});
