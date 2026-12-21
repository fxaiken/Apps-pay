const CACHE = "sumico-573m42";
const FILES = ["./","./index.html","./assets/aes-Dv6rrCXw.js","./assets/index-CaHRcyvi.js","./assets/index-dlB3LmZQ.css","./assets/pbkdf2-DTOtp2t-.js","./assets/sha2-Mt9Geoih.js","./assets/utils-BBwtvWHu.js","./assets/web-BLzEnmvG.js","./assets/web-BY3Kuzx_.js","./assets/web-D4pLEziF.js","./assets/web-DWRZFBkJ.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // mapas e brokers: sempre pela rede
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) =>
      hit || fetch(e.request).catch(() => (e.request.mode === "navigate" ? caches.match("./index.html", { ignoreVary: true }) : Response.error())),
    ),
  );
});
