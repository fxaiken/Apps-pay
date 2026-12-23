/* Guarda a app e a base de dados para uso offline. Contas e IA precisam de rede. */
const V = "hub-v1";
const PAGES = ["/", "/map", "/assistant", "/missions", "/plan", "/operations", "/vehicles", "/garage", "/finance", "/market", "/couple", "/secrets", "/community", "/profile", "/sources", "/more", "/login"];
const assets = (html) => [...new Set(html.match(/\/_next\/static\/[^"'\\ )]+/g) || [])];
async function savePage(c, path, res) {
  const html = await res.clone().text();
  await c.put(path, res);
  await Promise.all(assets(html).map(async (a) => { if (!(await c.match(a))) { const r = await fetch(a).catch(() => null); if (r && r.ok) await c.put(a, r); } }));
}
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await Promise.all([...PAGES, "/api/data"].map(async (p) => { const r = await fetch(p, { cache: "no-cache" }).catch(() => null); if (r && r.ok) await (p.startsWith("/api") ? c.put(p, r) : savePage(c, p, r)); }));
  })());
});
self.addEventListener("activate", (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== V) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.startsWith("/_next/static/") || u.pathname.startsWith("/icons/")) {
    e.respondWith((async () => { const c = await caches.open(V); const hit = await c.match(u.pathname); if (hit) return hit; const r = await fetch(e.request); if (r.ok) await c.put(u.pathname, r.clone()); return r; })());
  } else if (u.pathname === "/api/data") {
    e.respondWith((async () => { const c = await caches.open(V); try { const r = await fetch(e.request); if (r.ok) await c.put("/api/data", r.clone()); return r; } catch (x) { const h = await c.match("/api/data"); if (h) return h; throw x; } })());
  } else if (e.request.mode === "navigate") {
    e.respondWith((async () => { const c = await caches.open(V); try { const r = await fetch(e.request); if (r.ok) e.waitUntil(savePage(c, u.pathname, r.clone())); return r; } catch { return (await c.match(u.pathname)) || (await c.match("/")) || Response.error(); } })());
  }
});
