// Testa a versão web publicada (raw.githack.com a servir sumico-web/ do GitHub):
// abre, corre o "Testar ligação" e joga o início de uma sala com dois browsers pela internet.
import { chromium, devices } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const URL = process.env.WEB_URL;
const OUT = "web-out";
mkdirSync(OUT, { recursive: true });
const log = [];
const say = (m) => (console.log(m), log.push(m));
let failed = false;
const check = (c, m) => {
  say(`${c ? "OK" : "FALHA"} ${m}`);
  if (!c) failed = true;
};

const b = await chromium.launch();
try {
  const mk = async (dev, lat) => {
    const ctx = await b.newContext({ ...devices[dev], geolocation: { latitude: lat, longitude: -9.1393, accuracy: 6 }, permissions: ["geolocation"] });
    const p = await ctx.newPage();
    p.on("dialog", (d) => d.accept());
    p.on("pageerror", (e) => say(`ERRO JS: ${e.message}`));
    p.on("console", (m) => m.type() === "error" && say(`consola: ${m.text().slice(0, 200)}`));
    p.on("requestfailed", (r) => say(`pedido falhou: ${r.url().slice(-60)} ${r.failure()?.errorText}`));
    p.on("response", (r) => {
      if (/\.(js|css)$/.test(r.url())) say(`ficheiro: ${r.url().split("/").pop()} ${r.status()} ${r.headers()["content-type"]}`);
    });
    return p;
  };
  const a = await mk("iPhone 13", 38.7223);
  // O raw.githack.com mostra antes uma página "One more step" com um botão "Open the page".
  const open = async (p) => {
    const res = await p.goto(URL);
    const gate = p.getByText("Open the page");
    if (await gate.isVisible({ timeout: 4000 }).catch(() => false)) {
      say("página intermédia do githack: a carregar em \"Open the page\"");
      await p.screenshot({ path: `${OUT}/web-0-githack.png` });
      await gate.click();
    }
    return res;
  };
  const res = await open(a);
  check(res?.ok() && (res.headers()["content-type"] ?? "").includes("text/html"), `página servida como HTML (${res?.status()} ${res?.headers()["content-type"]})`);
  await a.waitForSelector(".modes", { timeout: 30_000 });
  await a.waitForTimeout(2000);
  await a.screenshot({ path: `${OUT}/web-1-menu.png` });
  check(await a.evaluate(() => !!navigator.serviceWorker?.controller || navigator.serviceWorker?.ready.then(() => true)), "service worker activo (abre sem internet)");

  await a.click("text=Jogar com amigos");
  await a.click("text=Testar ligação");
  await a.waitForSelector("#diag-estado[data-ok]", { timeout: 40_000 });
  const diag = (await a.locator("#diag-estado").innerText()).replace(/\n/g, " ");
  await a.screenshot({ path: `${OUT}/web-2-diagnostico.png` });
  check((await a.locator("#diag-estado").getAttribute("data-ok")) === "sim", `ligação online: ${diag}`);

  await a.click("text=← Voltar");
  await a.click("text=Jogar com amigos");
  await a.fill("#nome", "iPhone");
  await a.click("text=Criar sala");
  await a.waitForSelector(".room-code", { timeout: 30_000 });
  const code = (await a.locator(".room-code").innerText()).trim();
  const c = await mk("Pixel 7", 38.7226);
  await open(c);
  await c.click("text=Jogar com amigos");
  await c.fill("#nome", "Android");
  await c.fill('[aria-label="Código da sala"]', code);
  await c.click('button:has-text("Entrar")');
  await c.waitForSelector(".room-code", { timeout: 30_000 });
  await a.waitForFunction(() => document.querySelectorAll(".players li").length >= 2, null, { timeout: 20_000 });
  await a.screenshot({ path: `${OUT}/web-3-sala.png` });
  check(true, `sala ${code}: dois browsers juntos pela internet`);
  await a.click('button:has-text("Começar partida"):not([disabled])', { timeout: 20_000 });
  await c.waitForSelector(".hud-top", { timeout: 20_000 });
  await c.waitForTimeout(1500);
  await c.click(".reveal", { timeout: 3000 }).catch(() => {});
  await c.waitForTimeout(5000);
  await c.screenshot({ path: `${OUT}/web-4-partida.png` });
  const tiles = await c.evaluate(() => [...document.querySelectorAll(".tiles-dark img.leaflet-tile-loaded")].map((i) => new URL(i.src).host));
  check(tiles.length > 0, `mapa das ruas carregou: ${tiles.length} mosaicos (${[...new Set(tiles)].join(", ") || "nenhum"})`);
  check(true, `partida começou: ${(await c.locator(".hud-top").innerText()).replace(/\n/g, " | ")}`);
} catch (e) {
  check(false, e.message.split("\n")[0]);
  for (const ctx of b.contexts()) for (const pg of ctx.pages()) await pg.screenshot({ path: `${OUT}/web-falha.png` }).catch(() => {});
}
writeFileSync(`${OUT}/relatorio.txt`, log.join("\n"));
await b.close();
process.exit(failed ? 1 : 0);
