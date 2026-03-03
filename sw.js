const CACHE_NAME = "budget-ai-v1";
const STATIC_URLS = [
  "index.html",
  "styles.css",
  "script.js",
  "manifest.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const isSameOrigin = url.origin === location.origin;
  const isRoot = url.pathname === "/" || url.pathname === "";

  if (!isSameOrigin && !url.href.startsWith("https://cdn.jsdelivr.net/")) {
    return;
  }

  const cacheKey = isRoot && isSameOrigin ? new Request(new URL("index.html", url.origin), { method: request.method }) : request;

  event.respondWith(
    caches.match(cacheKey).then((cached) => {
      if (cached) return cached;
      return fetch(request).then(
        (response) => {
          if (response && response.status === 200) {
            const toCache = isSameOrigin || url.href.includes("cdn.jsdelivr.net");
            if (toCache) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
              if (isRoot && isSameOrigin) {
                caches.open(CACHE_NAME).then((cache) => cache.put(new Request(new URL("index.html", url.origin)), response.clone()));
              }
            }
          }
          return response;
        },
        () => {
          if (isRoot && isSameOrigin) return caches.match("index.html");
          if (isSameOrigin) return caches.match(request);
          return null;
        }
      );
    })
  );
});
