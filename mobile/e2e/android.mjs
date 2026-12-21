// Teste de ponta a ponta no emulador Android (corre no GitHub Actions).
//
// 1. Instala o APK, dá as permissões e põe o GPS do emulador em Lisboa.
// 2. A app (o "telemóvel") cria uma sala online — sem servidor: é ela a árbitra.
// 3. Um segundo jogador, num Chromium no mesmo computador, entra pelo código através dos
//    brokers MQTT públicos (internet a sério).
// 4. Partida completa: papéis, radar, ecrã do anfitrião desligado 30 s, captura, fim.
// 5. Procura crashes no logcat. Capturas de ecrã e relatório em e2e-out/.

import { _android, chromium } from "playwright";
import { execSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const PKG = "app.sumico.gps";
const APK = resolve(process.env.APK ?? "sumico.apk");
const DIST = resolve(process.env.DIST ?? "mobile/dist");
const OUT = resolve("e2e-out");
mkdirSync(OUT, { recursive: true });

const log = [];
const say = (m) => {
  const line = `[${new Date().toISOString().slice(11, 19)}] ${m}`;
  console.log(line);
  log.push(line);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (cmd) => execSync(`adb ${cmd}`, { encoding: "utf8", maxBuffer: 512 * 1024 * 1024 }).trim();

// ---------------------------------------------------------------- servidor estático (jogador 2)
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
const web = createServer((req, res) => {
  let p = join(DIST, decodeURIComponent((req.url ?? "/").split("?")[0]));
  if (!existsSync(p) || p.endsWith("/")) p = join(DIST, "index.html");
  res.writeHead(200, { "Content-Type": TYPES[extname(p)] ?? "application/octet-stream" });
  res.end(readFileSync(p));
}).listen(4180);

// ---------------------------------------------------------------- GPS do emulador
let gps = { lat: 38.7223, lng: -9.1393 };
const setGps = (lat, lng) => {
  gps = { lat, lng };
  try {
    adb(`emu geo fix ${lng} ${lat}`);
  } catch (e) {
    say(`geo fix falhou: ${e.message}`);
  }
};
const gpsTimer = setInterval(() => setGps(gps.lat, gps.lng), 2000);

let device, page, browser, other;
let failed = null;
const shot = async (name) => {
  try {
    if (device) writeFileSync(join(OUT, `${name}-telemovel.png`), await device.screenshot());
  } catch (e) {
    say(`captura do telemóvel falhou: ${e.message}`);
  }
  try {
    if (other) await other.screenshot({ path: join(OUT, `${name}-browser.png`) });
  } catch {
    /* ignora */
  }
};
const check = (cond, msg) => {
  if (!cond) throw new Error(msg);
  say(`OK ${msg}`);
};
// O Android pode fechar a app (no emulador acontece quando os Google Play Services reiniciam).
// Nesse caso reabre-se a app: a sala tem de retomar sozinha (sessão guardada).
let reopened = 0;
const hookPage = (p) => {
  p.on("dialog", (d) => d.accept());
  p.on("pageerror", (e) => say(`ERRO JS no telemóvel: ${e.message}`));
};
const ensure = async () => {
  if (page && !page.isClosed()) return;
  reopened++;
  say("a app foi fechada pelo Android: a reabrir");
  await device.shell(`monkey -p ${PKG} -c android.intent.category.LAUNCHER 1`);
  const wv = await device.webView({ pkg: PKG }, { timeout: 60_000 });
  page = await wv.page();
  hookPage(page);
  await page.waitForSelector(".hud-top, .overlay .sheet", { timeout: 40_000 });
  await page.click(".reveal", { timeout: 2000 }).catch(() => {});
  say(`OK a partida retomou depois de reabrir: ${await hud(page)}`);
};

const hud = async (p) => ((await p.locator(".hud-top").innerText().catch(() => "?")) || "").replace(/\n/g, " | ");

try {
  [device] = await _android.devices();
  check(!!device, "emulador encontrado");
  say(`Android ${adb("shell getprop ro.build.version.release")}, WebView ${adb("shell dumpsys webviewupdate | grep 'Current WebView package' || true")}`);

  await device.installApk(APK);
  for (const perm of ["ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "POST_NOTIFICATIONS"]) {
    try {
      await device.shell(`pm grant ${PKG} android.permission.${perm}`);
    } catch {
      /* versões antigas não têm POST_NOTIFICATIONS */
    }
  }
  await device.shell("cmd location set-location-enabled true").catch(() => {});
  setGps(gps.lat, gps.lng);
  adb("logcat -c");

  await device.shell(`monkey -p ${PKG} -c android.intent.category.LAUNCHER 1`);
  const webview = await device.webView({ pkg: PKG }, { timeout: 60_000 });
  page = await webview.page();
  hookPage(page);
  await page.waitForSelector(".modes", { timeout: 30_000 });
  await sleep(1500);
  await shot("01-menu");
  check(true, "app abriu no menu");

  // ---- o telemóvel cria a sala
  await page.click("text=Jogar com amigos");
  await page.fill("#nome", "Telemovel");
  const t0 = Date.now();
  await page.click("text=Criar sala");
  await page.waitForSelector(".room-code", { timeout: 60_000 });
  const code = (await page.locator(".room-code").innerText()).trim();
  check(/^[A-Z0-9]{6}$/.test(code), `sala criada no telemóvel: ${code} (${Date.now() - t0} ms)`);

  // ---- segundo jogador no browser, 40 m ao lado
  browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 800 },
    geolocation: { latitude: 38.7226, longitude: -9.139, accuracy: 6 },
    permissions: ["geolocation"],
  });
  other = await ctx.newPage();
  other.on("dialog", (d) => d.accept());
  other.on("pageerror", (e) => say(`ERRO JS no browser: ${e.message}`));
  await other.goto("http://localhost:4180/");
  await other.click("text=Jogar com amigos");
  await other.fill("#nome", "Browser");
  await other.fill('[aria-label="Código da sala"]', code);
  const t1 = Date.now();
  await other.click('button:has-text("Entrar")');
  await other.waitForSelector(".room-code", { timeout: 45_000 });
  check(true, `browser entrou na sala pela internet (${Date.now() - t1} ms)`);

  await page.waitForFunction(() => document.querySelectorAll(".players li").length >= 2, null, { timeout: 30_000 });
  check(true, "o telemóvel vê os 2 jogadores no lobby");
  await shot("02-lobby");

  // ---- começar
  await page.locator(".choice", { hasText: "Tempo para se esconderem" }).locator("button", { hasText: "1 min" }).click();
  await page.locator(".choice", { hasText: "Radar a cada" }).locator("button", { hasText: "1 min" }).click();
  await page.waitForSelector('button:has-text("Começar partida"):not([disabled])', { timeout: 60_000 });
  check(true, "GPS do telemóvel pronto");
  await page.click('button:has-text("Começar partida")');
  await page.waitForSelector(".reveal", { timeout: 20_000 });
  await sleep(1200);
  await shot("03-papel");
  await page.click(".reveal", { timeout: 3000 }).catch(() => {});
  await other.waitForSelector(".hud-top", { timeout: 20_000 });
  await sleep(1500);
  await other.click(".reveal", { timeout: 3000 }).catch(() => {});
  say(`telemóvel: ${await hud(page)}`);
  say(`browser: ${await hud(other)}`);
  const phoneIsHunter = (await hud(page)).includes("🔴 Caçador");
  check(phoneIsHunter !== (await hud(other)).includes("🔴 Caçador"), `papéis sorteados (telemóvel é ${phoneIsHunter ? "caçador" : "fugitivo"})`);

  // ---- ecrã do anfitrião desligado: a sala tem de continuar a responder
  await sleep(10_000);
  await device.shell("input keyevent 26");
  say("ecrã do telemóvel desligado");
  const before = await hud(other);
  const servedBefore = await page.evaluate(() => globalThis.__sumico?.served ?? 0).catch(() => -1);
  const samples = [];
  for (let i = 0; i < 10; i++) {
    await sleep(3000);
    samples.push(!(await hud(other)).includes("Sem ligação"));
  }
  const during = await hud(other);
  say(`browser com o ecrã do anfitrião desligado: ${during}`);
  say(`amostras (3 s) com ligação: ${samples.map((x) => (x ? "✓" : "✗")).join("")}`);
  check(samples.filter((x) => !x).length <= 1 && samples.at(-1), "a sala continua a responder com o ecrã do anfitrião desligado");
  check(before !== during, "o relógio do jogo continuou a andar");
  await device.shell("input keyevent 224"); // acordar
  await device.shell("wm dismiss-keyguard").catch(() => {});
  await sleep(2000);
  await ensure();
  const st = await page.evaluate(() => globalThis.__sumico).catch(() => null);
  say(`o anfitrião respondeu a ${st ? st.served - servedBefore : "?"} pedidos enquanto o ecrã esteve desligado`);

  // ---- o Android mata a app do anfitrião: ao reabrir, a sala tem de retomar
  await device.shell(`am force-stop ${PKG}`);
  say("app do anfitrião fechada à força");
  await sleep(4000);
  await ensure();
  await sleep(8000);
  const afterKill = await hud(other);
  say(`browser depois de o anfitrião reabrir: ${afterKill}`);
  check(!afterKill.includes("Sem ligação"), "a sala retomou depois de a app do anfitrião ser fechada");

  // ---- radar
  await sleep(12_000);
  await ensure();
  await sleep(3000);
  await shot("04-radar");
  const pinsPhone = await page.locator(".pin").allInnerTexts();
  const pinsOther = await other.locator(".pin").allInnerTexts();
  say(`marcas no telemóvel: ${JSON.stringify(pinsPhone)} | no browser: ${JSON.stringify(pinsOther)}`);
  check(pinsPhone.length > 0 && pinsOther.length > 0, "o radar mostrou o outro jogador nos dois lados");
  const tiles = await page.evaluate(() => [...document.querySelectorAll(".tiles-dark img.leaflet-tile-loaded")].map((i) => new URL(i.src).host));
  say(`mosaicos do mapa carregados no telemóvel: ${tiles.length} (${[...new Set(tiles)].join(", ") || "nenhum"})`);
  check(tiles.length > 0, "o mapa das ruas carregou no telemóvel");

  // ---- juntar os dois e apanhar
  setGps(38.72231, -9.13931);
  await ctx.setGeolocation({ latitude: 38.72232, longitude: -9.13932, accuracy: 5 });
  await ensure();
  const hunterPage = phoneIsHunter ? page : other;
  await hunterPage.waitForSelector('button.btn.danger:has-text("Apanhar")', { timeout: 40_000 });
  check(true, "o caçador vê o botão Apanhar");
  await shot("05-apanhar");
  // como uma pessoa: se a captura for recusada (ex.: "GPS desactualizado"), tenta outra vez
  for (let t = 0; t < 6 && !(await other.locator(".overlay .sheet").count()); t++) {
    await hunterPage.click('button.btn.danger:has-text("Apanhar")', { timeout: 10_000 }).catch(() => {});
    await sleep(5000);
    const err = await hunterPage.locator(".error").allInnerTexts().catch(() => []);
    if (err.length) say(`captura recusada: ${err.join(" ")} — a tentar outra vez`);
  }
  await other.waitForSelector(".overlay .sheet", { timeout: 20_000 });
  await ensure();
  await page.waitForSelector(".overlay .sheet", { timeout: 20_000 });
  await other.waitForSelector(".overlay .sheet", { timeout: 20_000 });
  await sleep(1500);
  await shot("06-fim");
  check((await other.locator(".overlay").innerText()).includes("caçadores ganharam"), "fim de partida nos dois: os caçadores ganharam");

  // ---- link sumico://diagnostico: abre a app e testa a ligação (cifra + brokers + ida e volta)
  await page.click('button:has-text("Sair")').catch(() => {});
  await sleep(1500);
  await device.shell(`am start -a android.intent.action.VIEW -d sumico://diagnostico ${PKG}`);
  await ensure();
  await page.waitForSelector("#diag-estado[data-ok]", { timeout: 40_000 });
  const diag = (await page.locator("#diag-estado").innerText()).replace(/\n/g, " | ");
  await shot("07-diagnostico");
  say(`diagnóstico: ${diag}`);
  check((await page.locator("#diag-estado").getAttribute("data-ok")) === "sim", "o link sumico://diagnostico abriu e a ligação está pronta");
} catch (e) {
  failed = e;
  say(`FALHOU: ${e.message.split("\n")[0]}`);
  await shot("99-falha");
} finally {
  clearInterval(gpsTimer);
  try {
    const crash = adb(`logcat -d -b crash`);
    const fatal = adb(`logcat -d '*:E'`).split("\n").filter((l) => /FATAL EXCEPTION|AndroidRuntime: |Process: app\.sumico/.test(l));
    writeFileSync(join(OUT, "logcat-crash.txt"), `${crash}\n----\n${fatal.join("\n")}`);
    if (crash.includes(PKG) || fatal.some((l) => l.includes(PKG))) {
      say("CRASH da app no logcat:\n" + fatal.slice(0, 30).join("\n"));
      failed ??= new Error("a app crashou");
    } else say("OK sem crashes da app no logcat");
    writeFileSync(join(OUT, "logcat-sumico.txt"), adb(`logcat -d -t 20000`).split("\n").filter((l) => /sumico|Capacitor|chromium|Console/i.test(l)).slice(-400).join("\n"));
  } catch (e) {
    say(`logcat: ${e.message}`);
  }
  writeFileSync(join(OUT, "relatorio.txt"), log.join("\n"));
  await browser?.close().catch(() => {});
  web.close();
  process.exit(failed ? 1 : 0);
}
