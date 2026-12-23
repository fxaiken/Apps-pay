/** Gera hosted/dist: a app como página alojada no Claude, sem servidor. */
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."), out = path.join(root, "hosted/dist");
mkdirSync(out, { recursive: true });
const at = (f) => path.join(root, "hosted", f);
await build({ entryPoints: [at("main.tsx")], outfile: path.join(out, "app.js"), bundle: true, format: "iife", target: "es2022", jsx: "automatic", charset: "utf8", define: { "process.env.NODE_ENV": '"production"' }, tsconfig: path.join(root, "tsconfig.json"),
  plugins: [{ name: "hosted", setup(b) { b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: at("router.ts") })); b.onResolve({ filter: /^next\/link$/ }, () => ({ path: at("link.tsx") })); b.onResolve({ filter: /^@\/lib\/platform$/ }, () => ({ path: at("platform.ts") })); } }] });
const css = path.join(root, "src/app/globals.css");
writeFileSync(path.join(out, "app.css"), (await postcss([tailwind({ base: root })]).process(readFileSync(css, "utf8"), { from: css })).css);
const seed = JSON.parse(readFileSync(path.join(root, "src/data/seed.json"), "utf8")), regions = JSON.parse(readFileSync(path.join(root, "src/data/regions.json"), "utf8"));
writeFileSync(path.join(out, "entities.json"), "[\n" + seed.entities.map((e) => JSON.stringify(e)).join(",\n") + "\n]\n");
writeFileSync(path.join(out, "meta.json"), JSON.stringify({ version: seed.generatedAt, generatedAt: seed.generatedAt, gameVersion: seed.gameVersion, sources: seed.sources, regions }));
writeFileSync(path.join(out, "index.html"), `<!DOCTYPE html>
<html lang="pt"><head><meta charset="utf-8"><title>GTA VI Intelligence Hub</title>
<meta name="claude:search" content="Companion app for the GTA VI story: map, missions, robberies, vehicles, garage, money, relationship, secrets, session planner and assistant. The player records progress and gets sourced answers. Dark look with a pink and orange sunset. Independent fan project, also called a GTA 6 guide or tracker.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#050408"><link rel="stylesheet" href="app.css"></head>
<body class="font-sans antialiased"><div id="root"><p style="padding:40vh 0 0;text-align:center;color:#aaa3b8">A abrir…</p></div><script src="app.js"></script></body></html>
`);
