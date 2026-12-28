// Exporta os moldes de garments.ts para JSON. Uso: node models/export.mjs > moldes.json
import { createServer } from "../web/node_modules/vite/dist/node/index.js";
const s = await createServer({ root: new URL("../web", import.meta.url).pathname, server: { middlewareMode: true }, logLevel: "error" });
const { GARMENTS } = await s.ssrLoadModule("/src/garments.ts");
process.stdout.write(JSON.stringify(GARMENTS));
await s.close();
