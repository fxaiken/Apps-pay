const CACHE = "sumico-1iuq8kb";
const FILES = ["./","./index.html","./assets/aes-Ze11rGb6.js","./assets/index-Dr3VmqkM.js","./assets/index-dlB3LmZQ.css","./assets/pbkdf2-BtMMaBED.js","./assets/sha2-DH4GGt5m.js","./assets/utils-BBwtvWHu.js","./assets/web-6pDVXNqM.js","./assets/web-BVISExR-.js","./assets/web-CpfaDUPA.js","./assets/web-DmoUgAoW.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"];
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
