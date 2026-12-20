// Guarda o app no celular para abrir sem internet.
// Página: busca a versão nova quando há internet; sem internet usa a cópia salva.
// Leaflet, fontes e ícones: usa a cópia salva.
// Mapa: guarda só os pedaços já vistos (no máximo 400), para não sobrecarregar o servidor do OpenStreetMap.
const V = "fw-v2";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css", "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"];
const TILES = "fw-tiles";
const MAX_TILES = 400;

self.addEventListener("install", e => {
  // cache.add recusa respostas de outros sites (opacas); por isso busca e guarda com put.
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u =>
    fetch(new Request(u, {mode: u.startsWith("http") ? "no-cors" : "same-origin"}))
      .then(res => (res.ok || res.type === "opaque") ? c.put(u, res) : null).catch(() => {})
  ))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trimTiles() {
  const c = await caches.open(TILES), ks = await c.keys();
  for (let i = 0; i < ks.length - MAX_TILES; i++) await c.delete(ks[i]);
}

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);

  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then(res => {
      const cp = res.clone(); caches.open(V).then(c => c.put("index.html", cp)); return res;
    }).catch(() => caches.match("index.html").then(m => m || caches.match("./"))));
    return;
  }

  if (u.hostname.endsWith("tile.openstreetmap.org") || u.hostname.endsWith("basemaps.cartocdn.com")) {
    e.respondWith(caches.open(TILES).then(c => c.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === "opaque") { c.put(r, res.clone()).then(trimTiles); }
      return res;
    }))));
    return;
  }

  if (u.origin === location.origin || u.hostname === "unpkg.com" || u.hostname.endsWith("gstatic.com") || u.hostname === "fonts.googleapis.com") {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === "opaque") { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
      return res;
    })));
  }
});
