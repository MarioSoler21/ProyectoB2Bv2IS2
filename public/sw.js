// Service worker de Pedidly (PWA).
// Solo guarda en caché archivos estáticos con hash (/_next/static) e iconos.
// Las páginas y los datos siempre van a la red: son privados por empresa.
const CACHE = "pedidly-estaticos-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith("/_next/static/") && !url.pathname.startsWith("/icons/")) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const guardada = await cache.match(request);
      if (guardada) return guardada;
      const respuesta = await fetch(request);
      if (respuesta.ok) cache.put(request, respuesta.clone());
      return respuesta;
    }),
  );
});
