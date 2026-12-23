/** Testes no browser contra a build de produção (npm run build antes). Cada cenário usa contexto próprio e corre em paralelo. */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { mockAi, seen } from "./mock-ai.mjs";

const { chromium, devices } = createRequire(import.meta.url)("playwright");
const PORT = 3177, AI = 3178, BASE = `http://localhost:${PORT}`, TOKEN = "token-de-teste-0123456789";
const { defaultBrowserType: _b, ...phone } = devices["iPhone 14"];
const dir = mkdtempSync(path.join(tmpdir(), "hub-e2e-"));
const env = { ...process.env, DATA_DIR: dir, ADMIN_SETUP_TOKEN: TOKEN, APP_ORIGIN: BASE, ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: `http://localhost:${AI}`, ASSISTANT_MODEL: "", NO_PROXY: "localhost", no_proxy: "localhost" };
const srv = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { env, stdio: ["ignore", "pipe", "pipe"] });
let log = ""; srv.stdout.on("data", (d) => (log += d)); srv.stderr.on("data", (d) => (log += d));
const ai = await mockAi(AI);
for (let i = 0; i < 60; i++) { if (await fetch(BASE + "/api/status").then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 250)); }
const browser = await chromium.launch();
const problems = [];
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC", "base64");

async function ctx(opts = phone, o = {}) {
  const c = await browser.newContext({ ...opts, locale: "pt-PT", serviceWorkers: o.sw ? "allow" : "block" });
  c.setDefaultTimeout(9000);
  if (o.chapter) await c.addInitScript((ch) => { if (location.protocol === "http:" && !localStorage.getItem("hub.kv")) localStorage.setItem("hub.kv", JSON.stringify({ onboarded: [true, 1], chapter: [ch, 1] })); }, o.chapter);
  c.on("page", (p) => p.on("pageerror", (e) => problems.push(e.message)));
  const p = await c.newPage();
  return { c, p, go: async (u) => { await p.goto(BASE + u); await p.locator("h1").first().waitFor({ state: "attached" }); } };
}
const btn = (p, name, exact = true) => p.getByRole("button", { name, exact });
async function register(p, go, name) {
  await go("/login"); await btn(p, "Criar conta").first().click();
  await p.getByLabel("Nome público").fill(name); await p.getByLabel("Email").fill(`${name.toLowerCase()}@example.com`); await p.getByLabel("Palavra-passe", { exact: false }).fill("palavra-longa-1");
  await p.locator("form").getByRole("button", { name: "Criar conta" }).click(); await p.waitForURL("**/profile"); await p.getByText(`${name.toLowerCase()}@example.com`).waitFor();
}
const balance = (p) => p.getByTestId("balance").innerText();

const tests = {
  async "arranque, missão e recompensa pendente"() {
    const { c, p, go } = await ctx(); await go("/");
    await p.getByLabel("Dinheiro no jogo", { exact: false }).fill("1000"); await btn(p, "Começar").click(); await p.getByText("Próxima missão").waitFor();
    await go("/profile"); await p.getByRole("button", { name: "3", exact: true }).click();
    const data = await p.evaluate(() => fetch("/api/data").then((r) => r.json()));
    const m = data.entities.find((e) => e.type === "mission" && e.d.money?.[0] > 0 && e.ch === 3 && e.d.kind === "main");
    await go(`/missions?e=${m.id}`); const show = btn(p, "Ver mesmo assim"); await p.locator("dialog").waitFor(); if (await show.count()) await show.click();
    await p.locator("dialog").getByRole("button", { name: "Concluída", exact: true }).click(); await btn(p, "Desfazer conclusão").waitFor();
    await go("/finance"); assert.equal(await balance(p), "$1,000"); await btn(p, "Recebido").first().click();
    await p.waitForFunction((v) => document.querySelector("[data-testid=balance]").textContent === v, `$${(1000 + m.d.money[0]).toLocaleString("en-US")}`);
    await p.reload(); await p.getByTestId("balance").waitFor(); assert.notEqual(await balance(p), "$1,000"); await c.close();
  },
  async "finanças: 75.500 até 200.000"() {
    const { c, p, go } = await ctx(devices["Desktop Chrome"], { chapter: 3 }); await go("/finance");
    await p.getByLabel("Acertar com o valor", { exact: false }).fill("75500"); await btn(p, "Acertar").click(); await p.waitForFunction(() => document.querySelector("[data-testid=balance]").textContent === "$75,500");
    await p.getByLabel("Quero chegar a", { exact: false }).fill("200000"); await btn(p, "Criar meta").click(); await p.getByText("Faltam $124,500").waitFor(); await p.getByText("Como lá chegar").waitFor();
    await p.getByLabel("O quê").fill("Garagem"); await p.getByLabel("$", { exact: true }).fill("5500"); await btn(p, "Juntar").click(); await p.getByText("$70,000").waitFor(); await btn(p, "Paguei").click();
    await p.waitForFunction(() => document.querySelector("[data-testid=balance]").textContent === "$70,000"); await c.close();
  },
  async "pesquisa, ficha, favorito e mapa"() {
    const { c, p, go } = await ctx(phone, { chapter: 3 }); await go("/"); await btn(p, "Pesquisar").click(); await p.locator("dialog input").fill("urus");
    await p.locator("dialog li button").first().click(); await p.getByRole("dialog", { name: "Pegassi Toros" }).waitFor(); await btn(p, "Favorito").click();
    assert.ok(await p.locator('dialog a[href^="https://"]').count() > 0, "sem fontes"); await p.getByRole("link", { name: "Ver no mapa" }).click(); await p.waitForURL("**/map?focus=*");
    await btn(p, "Pegassi Toros").or(p.locator("button:has(.ring-4)")).first().waitFor(); await btn(p, "Aproximar").click(); await btn(p, "Afastar").click();
    await btn(p, "Categorias").click(); await btn(p, "Nenhuma").click(); await p.locator("dialog label", { hasText: "Ginásios" }).click(); await btn(p, "Fechar").click();
    await btn(p, "Lista").click(); assert.ok(await p.locator("dialog").getByText("Ginásios").count() > 0); await btn(p, "Fechar").click();
    await btn(p, "Favoritos").click(); await btn(p, "Pegassi Toros").waitFor(); await btn(p, "Pegassi Toros").click(); await btn(p, "Destino").click(); await btn(p, "Fechar").click();
    await p.locator('button[aria-label="Destinos"]').click(); await p.locator("dialog ol li").first().waitFor(); await btn(p, "Fechar").click();
    const box = await p.locator('[role="application"]').boundingBox(); const t0 = await p.locator("svg g").first().getAttribute("transform");
    await p.mouse.move(box.x + 100, box.y + 300); await p.mouse.down(); await p.mouse.move(box.x + 160, box.y + 340, { steps: 4 }); await p.mouse.up();
    assert.notEqual(await p.locator('[role="application"] svg g').first().getAttribute("transform"), t0); await c.close();
  },
  async "veículos: filtros e comparação"() {
    const { c, p, go } = await ctx(devices["Desktop Chrome"], { chapter: 3 }); await go("/vehicles"); await p.getByLabel("Procurar veículo").fill("Lamborghini"); await p.locator('button[aria-pressed]', { hasText: /^Comparar$/ }).nth(0).click(); await p.locator('button[aria-pressed]', { hasText: /^Comparar$/ }).nth(1).click();
    await btn(p, "Comparar 2").click(); assert.equal(await p.locator("dialog h3").count(), 2); await btn(p, "Fechar").click(); await p.getByLabel("Procurar veículo").fill(""); await btn(p, "Sem localizador").click(); await p.getByText(/^\d+ veículos$/).waitFor(); await btn(p, "Sem localizador").click(); await btn(p, "Mais rápidos").click(); await p.getByText("com valor medido", { exact: false }).waitFor(); await c.close();
  },
  async "garagem: registo, aviso de único e venda"() {
    const { c, p, go } = await ctx(phone, { chapter: 3 }); await go("/garage"); await p.getByText("Marca em baixo as garagens", { exact: false }).waitFor();
    const id = await p.evaluate(() => fetch("/api/data").then((r) => r.json()).then((d) => d.entities.find((e) => e.cat === "standout" && e.name.length > 8).name));
    await btn(p, "Registar veículo").click(); await p.locator("dialog input[type=search]").fill(id); await p.locator("dialog li button").first().click(); await p.getByLabel("Valor de venda", { exact: false }).fill("9000"); await btn(p, "Guardar").click();
    await p.getByText("Garagens cheias", { exact: false }).or(p.getByText("Marca em baixo as garagens", { exact: false })).waitFor(); await btn(p, "Vender").click(); await p.getByText("único e a venda pode ser irreversível", { exact: false }).waitFor(); await btn(p, "Confirmar venda").click();
    await p.getByText("Ainda não registaste nenhum veículo.").waitFor(); await go("/finance"); assert.equal(await balance(p), "$9,000"); await c.close();
  },
  async "planeador, operações e operação personalizada"() {
    const { c, p, go } = await ctx(phone, { chapter: 3 }); await go("/plan");
    for (const g of ["História", "Dinheiro", "Carros raros", "Relação", "Explorar", "Equipamento", "100%"]) { await btn(p, g).click(); await btn(p, /^Criar (nova )?sessão$/).click(); await p.locator("main ol li").first().waitFor(); }
    await btn(p, "Dinheiro").click(); await btn(p, "Criar nova sessão").click(); await p.locator("main ol li button[aria-pressed]").first().click(); await p.locator('main ol li button[aria-pressed="true"]').waitFor();
    await go("/operations"); await btn(p, "Criar operação").click(); await p.getByLabel("Nome", { exact: true }).fill("Noite"); await p.locator("dialog li input").first().check(); await btn(p, "Guardar operação").click(); await p.getByRole("heading", { name: "Noite" }).waitFor(); await p.locator("main li input[type=checkbox]").first().check();
    await btn(p, "Comparar").first().click(); await p.getByText("Comparar recompensas").waitFor(); await c.close();
  },
  async "casal, mercado, segredos e troféus"() {
    const { c, p, go } = await ctx(phone, { chapter: 3 }); await go("/couple"); await p.getByRole("radio", { name: /Running on Empty/ }).click(); await p.getByText("Recuperar a relação").first().waitFor(); await p.locator("main li input").first().check();
    await go("/market"); await p.getByLabel("Nome", { exact: true }).fill("Colar"); await p.getByLabel("Valor no jogo", { exact: false }).fill("5000"); await btn(p, "Juntar").click(); await btn(p, /Vender em Vape/).waitFor(); await btn(p, "Vendido").click(); await btn(p, "Contactos").click(); for (const n of ["Yasmani Cabrera", "Tyrone Russo", "Moses Watkins", "Randy Kozlov", "Bret Vogel", "Dre'Quan", "Billy", "Raul"]) await p.getByText(n, { exact: true }).waitFor();
    await go("/finance"); assert.equal(await balance(p), "$5,000");
    await go("/secrets"); await btn(p, "Meditação").click(); await p.getByText("0/29", { exact: false }).waitFor(); await btn(p, "Troféus").click(); await p.locator("main input[type=checkbox]").first().check(); await btn(p, "100%").click(); await p.getByText("Medida da app", { exact: false }).waitFor(); await c.close();
  },
  async "idiomas, exportar e recomeçar"() {
    const { c, p, go } = await ctx(phone, { chapter: 2 }); await go("/profile"); const [d] = await Promise.all([p.waitForEvent("download"), btn(p, "Exportar cópia").click()]); const f = path.join(dir, "copia.json"); await d.saveAs(f);
    await btn(p, "English").click(); await p.getByRole("heading", { name: "Profile", level: 1 }).waitFor(); await btn(p, "Español").click(); await p.getByRole("heading", { name: "Perfil", level: 1 }).waitFor(); await btn(p, "Português").click();
    await btn(p, "Recomeçar do zero").click(); await btn(p, "Apagar progresso").click(); await btn(p, "1").and(p.locator('[aria-pressed="true"]')).waitFor(); await p.locator('input[type=file]').setInputFiles(f); await btn(p, "2").and(p.locator('[aria-pressed="true"]')).waitFor(); await c.close();
  },
  async "todas as páginas sem transbordo, 3 formatos"() {
    for (const o of [phone, { viewport: { width: 820, height: 1180 } }, { viewport: { width: 1360, height: 850 } }]) { const { c, p, go } = await ctx(o, { chapter: 3 }); for (const u of ["/", "/map", "/assistant", "/missions", "/plan", "/operations", "/vehicles", "/garage", "/finance", "/market", "/couple", "/secrets", "/secrets?tab=full", "/community", "/profile", "/sources", "/more", "/login", "/admin"]) { await go(u); const w = await p.evaluate(() => { const vw = document.documentElement.clientWidth; return [...document.querySelectorAll("main *")].filter((e) => { const r = e.getBoundingClientRect(); if (r.right <= vw + 1 || r.width === 0) return false; for (let a = e; a; a = a.parentElement) { const s = getComputedStyle(a); if (s.overflowX !== "visible" || s.position === "fixed") return false; } return true; }).length; }); assert.equal(w, 0, `transbordo em ${u}`); } await c.close(); }
  },
  async "assistente com IA simulada e motor local"() {
    const { c, p, go } = await ctx(phone, { chapter: 3 }); await go("/assistant?q=" + encodeURIComponent("Onde encontro o Urus?")); await p.getByText("Resposta da IA", { exact: false }).waitFor();
    assert.ok(await btn(p, /^Pegassi Toros/).count()); const txt = await p.locator("main").innerText(); assert.ok(!txt.includes("[[") && !txt.includes("inventado"));
    const first = seen.find((s) => JSON.stringify(s.body.messages).includes("Onde encontro o Urus")); assert.equal(first.body.fallbacks, "default"); assert.ok(first.beta.includes("server-side-fallback")); assert.ok(!first.body.thread); assert.ok(JSON.stringify(first.body.messages).includes('chapter\\":3'));
    await p.locator('input[type=file]').setInputFiles({ name: "a.png", mimeType: "image/png", buffer: PNG }); await btn(p, "Remover foto").waitFor(); await btn(p, "Enviar").click(); await p.getByText("Resposta da IA", { exact: false }).nth(1).waitFor(); assert.ok(seen.some((s) => JSON.stringify(s.body.messages).includes('"image/jpeg"')));
    const q = p.getByLabel("A tua pergunta"); await q.fill("RECUSA"); await btn(p, "Enviar").click(); await p.getByText("A IA recusou", { exact: false }).waitFor(); await q.fill("FALHA carros sem localizador"); await btn(p, "Enviar").click(); await p.getByText("A IA falhou", { exact: false }).waitFor(); await c.close();
  },
  async "offline depois da primeira visita"() {
    const { c, p, go } = await ctx({ viewport: { width: 1200, height: 800 } }, { chapter: 3, sw: true }); await go("/"); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(async () => { const k = await caches.open("hub-v1"); return (await k.match("/api/data")) && (await k.match("/vehicles")) && (await k.match("/finance")) && (await k.match("/map")); }, null, { polling: 300 }); await p.waitForTimeout(1500);
    await c.setOffline(true); for (const u of ["/vehicles", "/finance", "/map"]) { await go(u); await p.locator("main h1").waitFor({ state: "attached" }); } await p.getByRole("link", { name: "Missões", exact: true }).click(); await p.getByRole("heading", { name: "Missões", level: 1 }).waitFor(); await go("/assistant?q=" + encodeURIComponent("Onde encontro o Urus?")); await p.getByText("Base de dados verificada", { exact: true }).waitFor(); await c.close();
  },
  async "contas, sincronização, comunidade e administração"() {
    const a = await ctx(phone, { chapter: 4 }); await register(a.p, a.go, "Ana"); await a.p.getByTestId("sync").getByText("Tudo sincronizado").waitFor();
    await a.p.getByText("Tornar esta conta administradora").click(); await a.p.getByLabel("Código definido no servidor").fill("errado-errado-errado"); await btn(a.p, "Ativar").click(); await a.p.getByText("Código inválido", { exact: false }).waitFor(); await a.p.getByLabel("Código definido no servidor").fill(TOKEN); await btn(a.p, "Ativar").click(); await a.p.getByText("Já és administrador").waitFor();
    const a2 = await ctx({ viewport: { width: 1200, height: 800 } }); await a2.go("/login"); await a2.p.getByLabel("Email").fill("ana@example.com"); await a2.p.getByLabel("Palavra-passe").fill("palavra-longa-1"); await a2.p.locator("form").getByRole("button", { name: "Entrar" }).click(); await a2.p.waitForURL("**/profile"); await btn(a2.p, "4").and(a2.p.locator('[aria-pressed="true"]')).waitFor();
    const b = await ctx(phone, { chapter: 2 }); await register(b.p, b.go, "Bruno"); await b.go("/community"); await btn(b.p, "Publicar").click(); await b.p.getByLabel("Título").fill("Carro na praia"); await b.p.getByLabel("O que viste", { exact: false }).fill("Vi um carro estacionado junto à praia."); await b.p.locator("#ph").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: PNG }); await b.p.locator("dialog form").getByRole("button", { name: "Publicar", exact: true }).click(); await b.p.getByText("Reportado pela comunidade").waitFor(); await b.p.getByText("Foto à espera de aprovação").waitFor();
    const img = await b.p.locator("article img").getAttribute("src"); const v = await ctx(); assert.equal((await v.c.request.get(BASE + img)).status(), 404); assert.equal((await b.c.request.get(BASE + "/api/admin/queue")).status(), 403); assert.equal((await v.c.request.post(BASE + "/api/posts", { data: {}, headers: { origin: "https://evil.example" } })).status(), 403); assert.equal((await v.c.request.post(BASE + "/api/posts", { data: {}, headers: { origin: BASE } })).status(), 401);
    await a.go("/community"); await btn(a.p, "Útil").click(); await a.p.locator("article button[aria-expanded]").click(); await a.p.getByLabel("Comentar").fill("Confirmo"); await btn(a.p, "Enviar").click(); await a.p.getByText("Confirmo").waitFor(); await btn(a.p, "Denunciar informação falsa").click(); await a.p.getByLabel("Motivo").fill("teste"); await btn(a.p, "Enviar denúncia").click();
    await a.go("/admin"); await a.p.getByText("Denúncias").waitFor(); await btn(a.p, "Aprovar foto").click(); await btn(a.p, "Aprovar foto").waitFor({ state: "detached" }); assert.equal((await v.c.request.get(BASE + img)).status(), 200); await btn(a.p, "Verificar").click(); await a.p.getByText("Nada por verificar.").waitFor();
    await btn(a.p, "Dados").click(); await a.p.getByLabel("Procurar ficha", { exact: false }).fill("Pegassi Toros"); await a.p.locator("main li button").first().click(); await a.p.getByLabel("Posição exata", { exact: false }).fill("700, 1000"); await btn(a.p, "Guardar").click(); await btn(a.p, "Repor original").waitFor(); const d = await (await v.c.request.get(BASE + "/api/data")).json(); assert.deepEqual(d.entities.find((e) => e.id === "car-pegassi-toros").xy, [700, 1000]); await btn(a.p, "Repor original").click(); await a.p.getByText("Sem alterações.").waitFor();
    await btn(a.p, "Contas").click(); await a.p.locator("li", { hasText: "bruno@example.com" }).getByRole("button", { name: "Recuperar acesso" }).click(); const link = await a.p.getByLabel("URL").inputValue(); await v.p.goto(link); await v.p.getByLabel("Palavra-passe", { exact: false }).fill("outra-palavra-2"); await v.p.getByRole("button", { name: "Guardar" }).click(); await v.p.waitForURL("**/profile"); await v.p.getByText("bruno@example.com").waitFor();
    assert.equal((await b.c.request.post(BASE + "/api/profile", { data: { kv: {} }, headers: { origin: BASE } })).status(), 401); await btn(v.p, "Apagar conta").click(); await v.p.locator("dialog").getByLabel("Palavra-passe").fill("outra-palavra-2"); await btn(v.p, "Apagar definitivamente").click(); await v.p.getByText("Entrar ou criar conta").waitFor();
    for (const x of [a, a2, b, v]) await x.c.close();
  },
};
const only = process.argv[2]; let bad = 0; const queue = Object.entries(tests).filter(([n]) => !only || n.includes(only));
await Promise.all([1, 2, 3].map(async () => { for (;;) { const t = queue.shift(); if (!t) return; const t0 = Date.now(); try { await t[1](); console.log(`ok    ${t[0]} (${Date.now() - t0} ms)`); } catch (e) { bad++; console.log(`FALHA ${t[0]}\n${String(e.stack).split("\n").slice(0, 14).join("\n")}`); } } }));
if (problems.length) { bad++; console.log("Erros na página:", [...new Set(problems)]); }
const errs = log.split("\n").filter((l) => /Error|⨯/.test(l)); if (errs.length) console.log("Servidor:", errs.slice(0, 5));
await browser.close(); ai.close(); srv.kill(); rmSync(dir, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
