const CACHE = "sumico-pr895g";
const FILES = ["./","./index.html","./assets/aes-Dwy6LVKj.js","./assets/index-Bqb0jxyx.css","./assets/index-tlUmiltw.js","./assets/pbkdf2-PM4B2UL4.js","./assets/sha2-DYIRtFbp.js","./assets/utils-BBwtvWHu.js","./assets/web-CTFgKjGw.js","./assets/web-eKHN2T9X.js","./assets/web-qV4qzK4W.js","./assets/web-t1p8YSAc.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"];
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
