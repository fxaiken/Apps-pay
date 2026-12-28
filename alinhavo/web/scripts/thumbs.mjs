// Gera public/blanks/*.webp e public/templates/*.webp. Uso: npm run thumbs
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "vite";
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await createServer({ server: { port: 5199 } });
await server.listen();
const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const open = async () => {
  const p = await b.newPage();
  p.on("pageerror", (e) => console.error("ERRO", e.message));
  await p.goto("http://localhost:5199/thumbs.html");
  await p.waitForFunction(() => document.title === "ready");
  return p;
};
const pages = [await open(), await open(), await open()];
const jobs = [
  ...(await pages[0].evaluate(() => window.ids)).map((g) => ["blanks", g, { garment: g, color: "#f4f4f2", fabric: "cotton", layers: [] }, 440]),
  ...(await pages[0].evaluate(() => window.templates)).map((m) => ["templates", m.id, m.d, 640]),
];
for (const d of ["blanks", "templates"]) mkdirSync(`public/${d}`, { recursive: true });
await Promise.all(pages.map(async (p) => {
  for (let j; (j = jobs.shift()); ) {
    const [dir, id, d, size] = j;
    const u = await p.evaluate(([x, yaw, s]) => window.shoot(x, yaw, s), [d, d.garment === "cap" ? -0.45 : 0, size]);
    writeFileSync(`public/${dir}/${id}.webp`, Buffer.from(u.split(",")[1], "base64"));
  }
}));
await b.close();
await server.close();
