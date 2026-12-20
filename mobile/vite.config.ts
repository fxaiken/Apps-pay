import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const shared = fileURLToPath(new URL("../src/lib/sumico-gps/protocol.ts", import.meta.url));
// motor e desenho do jogo da cidade (offline), partilhados com a versão web
const game = fileURLToPath(new URL("../src/components/sumico", import.meta.url));
// lógica do servidor do jogo: corre no telemóvel de quem cria a sala
const root = fileURLToPath(new URL("../src/", import.meta.url));
const mqttBrowser = fileURLToPath(new URL("./node_modules/mqtt/dist/mqtt.esm.js", import.meta.url));

export default defineConfig({
  base: "./",
  plugins: [react()],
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
