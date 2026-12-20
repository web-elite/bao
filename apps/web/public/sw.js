const name = "bao-offline-v2";
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(name)
      .then((cache) =>
        cache.addAll(["/offline.html", "/bao-assets/head.svg"]),
      ),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (req.mode === "navigate")
    event.respondWith(
      fetch(req, { cache: "no-store" }).catch(() =>
        caches.match("/offline.html"),
      ),
    );
  else if (url.pathname === "/bao-assets/head.svg")
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
