import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const CSP = "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data: https://*.googleapis.com https://*.googleusercontent.com";

// base relativo: os ficheiros são servidos de dentro do APK.
export default defineConfig({
  base: "./",
  plugins: [react(), { name: "csp", apply: "build", transformIndexHtml: (h) => h.replace("<title>", `<meta http-equiv="Content-Security-Policy" content="${CSP}" />\n    <title>`) }],
  build: { target: "es2020", outDir: "dist", assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 },
});
