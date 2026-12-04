const ROOT = new URL("./", self.location.href);
const CACHE_PREFIX = "adviento-" + ROOT.pathname + "-";
// Cambia esta versión cuando alteres los recursos base.
const CACHE = CACHE_PREFIX + "v1";
const SHELL = [
  "./", "index.html", "style.css", "calendarioData.js", "personalizacion.js", "ilustraciones.js",
  "juegos.js", "editor.js", "app.js", "fotos-offline.json",
  "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map(path => new Request(new URL(path, ROOT), {cache: "reload"})));
    const list = await cache.match(new URL("fotos-offline.json", ROOT));
    const photos = await list.json();
    await Promise.allSettled(photos.map(photo => cache.add(new URL(photo, ROOT))));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  if (request.mode !== "navigate" && !SHELL.includes(url.pathname.slice(ROOT.pathname.length)) && !url.pathname.startsWith(new URL("fotos/", ROOT).pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok) {
        try { await cache.put(request, response.clone()); } catch {}
      }
      if (response.ok || response.status < 500) return response;
    } catch {}
    const stored = await cache.match(request, {ignoreSearch: true});
    if (stored) return stored;
    if (request.mode === "navigate") return cache.match(new URL("index.html", ROOT));
    return Response.error();
  })());
});
