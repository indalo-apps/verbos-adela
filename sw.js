// Irregular Verbs: funciona sin conexión.
// La página siempre se pide primero a internet (así llegan las versiones nuevas);
// si no hay conexión, se usa la última copia guardada.
// Al subir una versión nueva, cambia el nombre de la caché y se borra la anterior.
const CACHE = "irregular-verbs-51";
const CORE = ["./", "index.html", "nunito.woff", "lexend.woff2", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "icon-152.png", "icon-167.png", "icon-maskable-512.png", "favicon-32.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("irregular-verbs") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Comprobación de versión nueva (?v=…) y version.json: siempre de internet, nunca de la copia
  if (url.pathname.endsWith("version.json") || (url.origin === location.origin && url.searchParams.has("v") && /^\d{10,}$/.test(url.searchParams.get("v")))) return;

  if (url.origin !== location.origin) return;

  // la app y sus archivos: primero internet; si falla o tarda más de 3 segundos, la copia guardada
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const nav = req.mode === "navigate";
    let put = null;
    const net = fetch(req, { cache: "no-store" }).then(res => {
      if (res.ok) put = c.put(nav ? "index.html" : req, res.clone());
      return res;
    });
    e.waitUntil(net.then(() => put).catch(() => {}));
    const saved = async () => (nav ? await c.match("index.html") : null) || await c.match(req, { ignoreSearch: true });
    // al actualizar (…?v=52) se espera a internet: la copia guardada es la versión vieja
    if (url.searchParams.has("v")) { try { return await net; } catch (x) { return (await saved()) || Response.error(); } }
    const late = new Promise(ok => setTimeout(ok, 3000, null));
    const first = await Promise.race([net.catch(() => null), late]);
    if (first) return first;
    return (await saved()) || net.catch(() => Response.error());
  })());
});
