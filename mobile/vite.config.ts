import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * Service worker para a versão web (iPhone: "Adicionar ao ecrã principal"): guarda a app no
 * telemóvel para os modos offline abrirem sem internet. A lista de ficheiros vem do build.
 */
function serviceWorker(): Plugin {
  return {
    name: "sumico-sw",
    apply: "build",
    generateBundle(_, bundle) {
      const names = Object.keys(bundle).sort();
      const files = ["./", "./index.html", ...names.map((f) => `./${f}`), "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];
      // versão = resumo dos nomes (que já levam o hash do conteúdo): igual em compilações iguais
      let h = 0;
      for (const c of names.join("|")) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      const version = h.toString(36);
      const source = `const CACHE = "sumico-${version}";
const FILES = ${JSON.stringify(files)};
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
`;
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

const shared = fileURLToPath(new URL("../src/lib/sumico-gps/protocol.ts", import.meta.url));
// motor e desenho do jogo da cidade (offline), partilhados com a versão web
const game = fileURLToPath(new URL("../src/components/sumico", import.meta.url));
// lógica do servidor do jogo: corre no telemóvel de quem cria a sala
const root = fileURLToPath(new URL("../src/", import.meta.url));
const mqttBrowser = fileURLToPath(new URL("./node_modules/mqtt/dist/mqtt.esm.js", import.meta.url));

export default defineConfig({
  base: "./",
  plugins: [react(), serviceWorker()],
  resolve: {
    alias: [
      { find: "@shared/protocol", replacement: shared },
      { find: "@game", replacement: game },
      { find: /^@\/(.*)$/, replacement: `${root}$1` },
      { find: /^mqtt$/, replacement: mqttBrowser },
    ],
  },
  // WebViews Android mais antigas
  build: { target: ["es2020", "chrome87", "safari14"] },
  server: { host: true, port: 5173, fs: { allow: [".."] } },
});
