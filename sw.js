// Guarda la "carcasa" de la app para que abra sin conexión.
// Los datos de los Pokémon van aparte, en IndexedDB.
// Red primero (para recibir actualizaciones) y, si no hay red en 3 s, la copia guardada.
const V = "pokedex-v10";
const SHELL = ["./", "index.html", "battle.js", "runner.js", "memory.js", "maze.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^pokedex-v\d+$/.test(k) && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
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
      caches.match(e.request, { ignoreSearch: true }).then(hit => hit || net.catch(() => caches.match("index.html"))))
  );
});
