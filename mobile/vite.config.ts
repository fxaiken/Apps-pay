import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const shared = fileURLToPath(new URL("../src/lib/sumico-gps/protocol.ts", import.meta.url));
// motor e desenho do jogo da cidade (offline), partilhados com a versão web
const game = fileURLToPath(new URL("../src/components/sumico", import.meta.url));

export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: { alias: { "@shared/protocol": shared, "@game": game } },
  server: { host: true, port: 5173, fs: { allow: [".."] } },
});
