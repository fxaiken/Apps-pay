// Percorre a app compilada como um utilizador. Uso: npm run build && npm test
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { preview } from "vite";
const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = "test-output"; mkdirSync(OUT, { recursive: true });
const server = await preview({ preview: { port: Number(process.env.PORT ?? 5198) } });
const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];

async function app(name) {
  const c = await b.newContext({ viewport: { width: 412, height: 892 }, hasTouch: true, isMobile: true, locale: "pt-PT", acceptDownloads: true });
  const p = await c.newPage(); p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  p.on("console", (m) => m.type() === "error" && errors.push(`${name}: ${m.text()}`));
  await p.addInitScript(() => { window.opened = []; window.open = (u) => { window.opened.push(u); return null; }; });
  await p.goto(`http://localhost:${process.env.PORT ?? 5198}/`);
  p.shot = (n) => p.screenshot({ path: `${OUT}/${name}-${n}.png` });
  p.btn = (n, exact = true) => p.getByRole("button", { name: n, exact }).last();
  p.db = (k) => p.evaluate((key) => new Promise((r) => { const q = indexedDB.open("alinhavo"); q.onsuccess = () => { const g = q.result.transaction("state").objectStore("state").get(key); g.onsuccess = () => r(g.result); }; }), k);
  await p.shot("0-entrada");
  await p.btn("Continuar").click(); await p.btn("Continuar").click(); await p.btn("Começar a criar").click();
  return p;
}
const template = async (p, n) => { await p.getByRole("tab", { name: "Modelos" }).click(); await p.getByRole("button", { name: n, exact: false }).first().click(); await p.btn("Pronto").waitFor(); await p.waitForTimeout(900); };

async function design() {
  const p = await app("editor"); await p.waitForTimeout(400); await p.shot("1-criar");
  await p.getByRole("button", { name: /^Hoodies/ }).click(); await p.shot("2-pecas");
  await p.getByRole("button", { name: /^Hoodie custo/ }).click();
  await p.btn("Texto").waitFor(); await p.waitForTimeout(700); await p.shot("3-adicionar");
  await p.btn("Texto").click(); await p.getByRole("textbox", { name: "Texto" }).fill("MAPUTO\nNOITE"); await p.getByRole("textbox", { name: "Nome do design" }).fill("Noite");
  await p.btn("Letra").click(); await p.locator(".fonts button").nth(5).click();
  await p.btn("Efeitos").click(); await p.btn("Bordado").click(); await p.waitForTimeout(700); await p.shot("4-bordado");
  await p.btn("Tamanho").click();
  const was = (await p.db("projects"))[0].layers[0].scale, tape = await p.locator(".tape").boundingBox();
  await p.mouse.move(tape.x + 150, tape.y + 20); await p.mouse.down(); await p.mouse.move(tape.x + 60, tape.y + 20, { steps: 6 }); await p.mouse.up();
  let l = (await p.db("projects"))[0].layers[0]; const s0 = l.scale; assert.ok(s0 > was + 0.05, `escala ${was} -> ${s0}`);
  // arrastar a camada em cima do 3D
  const y0 = l.y, st = await p.locator(".stage").boundingBox();
  const cx = st.x + st.width / 2, cy = st.y + st.height * 0.52; await p.waitForTimeout(700);
  await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 6, cy + 45, { steps: 8 }); await p.mouse.up();
  l = (await p.db("projects"))[0].layers[0]; assert.ok(l.y > y0 + 20, `arrastar 3D: ${y0} -> ${l.y}`);
  await p.btn("Desfazer").click(); assert.equal((await p.db("projects"))[0].layers[0].y, y0, "desfazer"); await p.btn("Refazer").click();
  await p.locator(".ed-flip").getByRole("button", { name: "Costas" }).click(); await p.btn("Adicionar").click(); await p.btn("Formas").click(); await p.shot("5-formas"); await p.btn("flame").click(); await p.waitForTimeout(1200);
  await p.btn("Efeitos").click(); await p.btn("Meio-tom").click(); await p.waitForTimeout(500); await p.shot("6-costas");
  await p.btn("Favorito").click(); await p.btn("3D").click(); await p.waitForTimeout(500); await p.shot("7-plano");
  // arrastar na vista plana: a camada segue o dedo
  const f0 = (await p.db("projects"))[0].layers[1]; await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx - 30, cy + 30, { steps: 6 }); await p.mouse.up();
  const f1 = (await p.db("projects"))[0].layers[1]; assert.ok(f1.x < f0.x - 15 && f1.y > f0.y + 15, `arrastar plano: ${f0.x},${f0.y} -> ${f1.x},${f1.y}`);
  await p.btn("Posição").click(); await p.btn("Nuca").click(); assert.equal((await p.db("projects"))[0].layers[1].y, 235);
  await p.btn("3D").click(); await p.evaluate(() => alinhavoBack()); // botão voltar: larga a seleção
  await p.btn("Adicionar").waitFor();
  await p.btn("Adicionar").click(); await p.btn("Criar com IA").click(); await p.btn("Ligar a IA").waitFor(); await p.shot("8-ia"); await p.evaluate(() => alinhavoBack());
  // imagem com fundo liso -> recorte
  const png = Buffer.from((await p.evaluate(() => { const c = document.createElement("canvas"); c.width = 400; c.height = 300; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 400, 300); x.fillStyle = "#c22"; x.beginPath(); x.arc(200, 150, 80, 0, 7); x.fill(); return c.toDataURL(); })).split(",")[1], "base64");
  await p.btn("Adicionar").click(); await p.locator(".add-grid input[type=file]").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: png });
  await p.btn("Ordem").click(); await p.btn("Tirar fundo").click(); await p.waitForTimeout(600);
  const im = (await p.db("projects"))[0].layers[2]; assert.ok(Math.abs(im.ratio - 1) < 0.05, `recorte ${im.ratio}`);
  await p.btn("Cor da peça").click(); await p.btn("#1f4d3a").click(); await p.btn("Felpa pesada").click(); await p.shot("9-cor"); await p.btn("Fechar").click();
  await p.btn("Pronto").click(); await p.btn("Vender").waitFor(); await p.waitForTimeout(500); await p.shot("10-pronto");
  const dl = []; p.on("download", (d) => dl.push(d.suggestedFilename()));
  await p.btn("Guardar ficheiros de impressão").click(); await p.waitForFunction(() => document.querySelector(".toast.on")); await p.waitForTimeout(2500);
  assert.equal(dl.length, 5, dl.join()); assert.ok(dl.includes("noite-frente-4000px.png"), dl.join());
}

async function sell() {
  const p = await app("marca"); await template(p, "Maresia"); await p.shot("1-editor"); await p.btn("Pronto").click(); await p.btn("Vender").click();
  await p.getByLabel("Nome", { exact: true }).fill("Maré Alta"); await p.getByLabel("Frase curta").fill("Roupa com sal"); await p.getByLabel("WhatsApp").fill("+258 84 111 2222"); await p.btn("Guardar marca").click();
  await p.btn("Guardar produto").waitFor({ timeout: 30000 }); await p.getByLabel("Custo de produção").fill("600"); await p.getByLabel("Preço de venda").fill("1500"); await p.waitForTimeout(300); await p.shot("2-produto");
  assert.match(await p.locator(".profit").innerText(), /900/); await p.btn("Guardar produto").click();
  const [d] = await Promise.all([p.waitForEvent("download"), p.btn("Partilhar").click()]); await d.saveAs(`${OUT}/loja.html`);
  // o cliente encomenda na loja partilhada
  const shop = await p.context().newPage(); await shop.route("https://wa.me/**", (r) => r.fulfill({ body: "ok" })); const { pathToFileURL } = await import("node:url"); await shop.goto(pathToFileURL(`${OUT}/loja.html`).href); await shop.screenshot({ path: `${OUT}/marca-3-loja.png` });
  await shop.locator("[name=s]").selectOption("L"); await shop.locator("[name=q]").fill("2"); await shop.locator("[name=n]").fill("Zé Ação"); await shop.locator("[name=a]").fill("Av. 24 de Julho"); await Promise.all([shop.waitForURL(/wa\.me/), shop.locator("button").click()]);
  const u = new URL(shop.url()); assert.equal(u.pathname, "/258841112222"); const msg = u.searchParams.get("text"); await shop.close();
  await p.getByRole("button", { name: "Pedidos" }).last().click(); await p.btn("Registar pedido").click(); await p.getByLabel("Mensagem do cliente").fill(msg); await p.waitForTimeout(300); await p.shot("4-registar"); await p.getByRole("button", { name: /Guardar pedido/ }).click();
  const o = (await p.db("orders"))[0]; assert.deepEqual([o.size, o.qty, o.price, o.address.name], ["L", 2, 1500, "Zé Ação"]);
  await p.locator(".order").first().waitFor(); await p.waitForTimeout(400); await p.shot("5-pedidos"); await p.locator(".order").first().click(); await p.btn("Em produção").click(); await p.waitForTimeout(300); await p.shot("6-pedido"); await p.btn("Fechar").click();
  await p.locator("nav button").nth(3).click(); await p.waitForTimeout(400); assert.match(await p.locator(".figure").innerText(), /3.?000/); await p.shot("7-marca");
}

async function photo() {
  const p = await app("fotos"); await template(p, "Trovoada"); await p.btn("Pronto").click(); await p.btn("Sessão de fotos").click(); await p.waitForTimeout(400); await p.shot("1-sessao");
  await p.btn("Foco escuro").click(); await p.btn("Tirar foto").click(); await p.locator(".media-view img").waitFor({ timeout: 40000 }); await p.waitForTimeout(400); await p.shot("2-foto"); await p.btn("Fechar").click();
  await p.getByRole("tab", { name: "Vídeo" }).click(); await p.btn("Balanço").click(); await p.btn("1:1").click(); await p.btn("Criar vídeo").click(); await p.locator(".media-view video").waitFor({ timeout: 60000 }); await p.waitForTimeout(1200); await p.shot("3-video");
  const v = await p.locator("video").evaluate((x) => [x.videoWidth, x.error]); assert.deepEqual(v, [1080, null]); await p.btn("Fechar").click();
  await p.getByRole("tab", { name: "Modelo" }).click(); await p.waitForTimeout(200); await p.shot("4-modelo");
  await p.locator("nav button").nth(2).click(); await p.getByRole("tab", { name: "Painéis" }).click(); await p.btn("Novo painel").click(); await p.btn("Adicionar").click(); await p.locator(".sheet .blank-grid button").first().click(); await p.locator(".board img").waitFor(); await p.waitForTimeout(400); await p.shot("5-painel"); await p.btn("Voltar").click();
  await p.getByRole("tab", { name: "Designs" }).click(); await p.locator(".blank-grid button").first().click(); await p.btn("Encomendar amostra").click(); await p.getByLabel("Nome", { exact: true }).fill("Ana"); await p.getByLabel("Morada").fill("Rua 1"); await p.shot("6-amostra"); await p.getByRole("button", { name: /Enviar para a gráfica/ }).click(); await p.getByRole("tab", { name: /Amostras · 1/ }).waitFor({ timeout: 40000 });
  // cópia de segurança: ida e volta
  await p.locator("nav button").first().click(); await p.btn("Definições").click(); await p.waitForTimeout(200); await p.shot("7-definicoes"); const [d] = await Promise.all([p.waitForEvent("download"), p.btn("Fazer cópia").click()]); await d.saveAs(`${OUT}/copia.json`);
  const q = await app("copia"); await q.btn("Definições").click(); await q.locator("input[type=file]").setInputFiles(`${OUT}/copia.json`); await q.getByText("Cópia recuperada").waitFor(); assert.equal((await q.db("projects")).length, 1);
  await q.btn("English").click(); await q.getByText("Settings").first().waitFor();
}

/** API da Google simulada: confirma o que enviamos e o que fazemos com a resposta. */
async function ai() {
  const p = await app("ia"); const sent = [];
  const art = await p.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 512, 512); x.fillStyle = "#36c"; x.fillRect(156, 106, 200, 300); return c.toDataURL().split(",")[1]; });
  let polls = 0, bad = false;
  await p.route("https://generativelanguage.googleapis.com/**", async (r) => {
    const q = r.request(), u = q.url(); assert.equal(q.headers()["x-goog-api-key"], "chave-de-teste"); sent.push([u, q.postDataJSON()]);
    const json = (o, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
    if (bad) return json({ error: { message: "API key not valid" } }, 400);
    if (u.includes(":generateContent")) return json({ candidates: [{ content: { parts: [{ text: "ok" }, { inlineData: { mimeType: "image/png", data: art } }] } }] });
    if (u.includes(":predictLongRunning")) return json({ name: "models/veo/operations/1" });
    if (u.includes("/operations/")) return json(++polls < 2 ? { name: "models/veo/operations/1" } : { name: "models/veo/operations/1", done: true, response: { generateVideoResponse: { generatedSamples: [{ video: { uri: "https://generativelanguage.googleapis.com/v1beta/files/x:download" } }] } } });
    return r.fulfill({ contentType: "video/mp4", headers: { "access-control-allow-origin": "*" }, body: Buffer.from("mp4") });
  });
  await p.btn("Definições").click(); await p.getByLabel("Chave da IA da Google").fill("chave-de-teste"); await p.getByLabel("Modelo de imagem").focus(); await p.btn("Voltar").click();
  await template(p, "Capulana"); await p.btn("Adicionar").click(); await p.btn("Criar com IA").click(); await p.getByPlaceholder("Descreve").fill("um leão"); await p.waitForTimeout(300); await p.shot("1-prompt"); await p.btn("Criar desenho").click(); await p.btn("Tamanho").waitFor();
  const l = (await p.db("projects"))[0].layers.at(-1); assert.ok(Math.abs(l.ratio - 200 / 300) < 0.02, `fundo tirado ${l.ratio}`);
  await p.btn("Pronto").click(); await p.btn("Sessão de fotos").click(); await p.getByRole("tab", { name: "Modelo" }).click(); await p.btn("Homem").click(); await p.btn("Tirar foto").click(); await p.locator(".media-view img").waitFor({ timeout: 40000 }); await p.btn("Fechar").click();
  const body = sent.at(-1)[1]; assert.equal(body.contents[0].parts.length, 2); assert.match(body.contents[0].parts[0].text, /adult man/); assert.equal(body.generationConfig.imageConfig.aspectRatio, "4:5");
  await p.getByRole("tab", { name: "Vídeo" }).click(); await p.btn("Com IA, realista").click(); await p.btn("Criar vídeo").click(); await p.locator(".media-view video").waitFor({ timeout: 50000 }); await p.btn("Fechar").click();
  bad = true; await p.getByRole("tab", { name: "Produto" }).click(); await p.btn("Tirar foto").click(); await p.getByText("A chave da IA não foi aceite").waitFor();
  errors.splice(0, errors.length, ...errors.filter((e) => !(e.startsWith("ia:") && /400|ERR_|MEDIA|demux/i.test(e)))); // o erro 400 e o mp4 falso são de propósito
}

const all = { design, sell, photo, ai }, pick = process.argv[2]; if (pick) for (const k of Object.keys(all)) if (k !== pick) delete all[k];
const r = await Promise.allSettled(Object.values(all).map((f) => f()));
r.forEach((x, i) => console.log(x.status === "fulfilled" ? "OK   " : "FALHA", Object.keys(all)[i], x.reason?.stack?.split("\n").slice(0, 6).join("\n") ?? ""));
if (errors.length) console.log("ERROS NA PÁGINA\n" + [...new Set(errors)].join("\n"));
await b.close(); await server.close();
process.exit(errors.length || r.some((x) => x.status === "rejected") ? 1 : 0);
