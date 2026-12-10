// v1: guarda la página para que abra sin conexión. Los Pokémon van en IndexedDB.
const V = "pokedex-v1-catalogo-10";
const SHELL = ["./", "index.html", "manifest.webmanifest", "../icon-180.png", "../icon-192.png", "../icon-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("pokedex-v1-catalogo") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const net = fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); }
    return r;
  });
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 3000));
  e.respondWith(
    Promise.race([net, timeout]).catch(() =>
      caches.match(e.request, { ignoreSearch: true, cacheName: V }).then(hit => hit || net.catch(() => caches.match("index.html", { cacheName: V }))))
  );
});
