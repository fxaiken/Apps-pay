import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const shared = fileURLToPath(new URL("../src/lib/sumico-gps/protocol.ts", import.meta.url));

export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: { alias: { "@shared/protocol": shared } },
  server: { host: true, port: 5173, fs: { allow: [".."] } },
});
