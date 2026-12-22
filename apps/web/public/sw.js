const offline = "/offline.html";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open("rg-public-1")
      .then((c) => c.addAll([offline, "/icon-192.png", "/icon-512.png"])),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.mode === "navigate" &&
    new URL(e.request.url).origin === self.location.origin
  )
    e.respondWith(fetch(e.request).catch(() => caches.match(offline)));
});
