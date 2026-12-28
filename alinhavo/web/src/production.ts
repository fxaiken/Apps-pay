import { printFile } from "./compose";
import { fabricById, garmentName, COLORS, garmentById } from "./garments";
import { getLang, t } from "./i18n";
import type { OutFile } from "./native";
import { getAsset } from "./store";
import type { Address, Brand, Order, Product, Project } from "./types";
import { layerName, money, slug, toBlob } from "./util";
import { snapshot } from "./viewer";

const colourName = (hex: string) => { const c = COLORS.find((x) => x.hex === hex); return c ? `${t(...c.name)} (${hex})` : hex; };
const EFFECT: Record<string, [string, string]> = { embroidery: ["bordado", "embroidery"], puff: ["tinta puff", "puff ink"], foil: ["película metalizada", "foil"] };

export function specText(p: Project, extra: string[] = []): string {
  const lines = [p.name, `${t("Peça", "Garment")}: ${garmentName(p.garment)}`, `${t("Cor", "Colour")}: ${colourName(p.color)}`, `${t("Tecido", "Fabric")}: ${t(...fabricById(p.fabric).name)}`];
  for (const s of ["front", "back"] as const) {
    const l = p.layers.filter((x) => x.side === s && !x.hidden); if (!l.length) continue;
    lines.push("", s === "front" ? t("FRENTE", "FRONT") : t("COSTAS", "BACK"), ...l.map((x) => `- ${layerName(x)}${EFFECT[x.effect] ? ` · ${t(...EFFECT[x.effect])}` : ""}`));
  }
  return [...lines, ...(extra.length ? ["", ...extra] : [])].join("\n");
}
/** Tudo o que a gráfica precisa: arte com fundo transparente, maquete e ficha. */
export async function printPack(p: Project, extra: string[] = []): Promise<{ files: OutFile[]; text: string }> {
  const files: OutFile[] = [], n = slug(p.name);
  for (const s of ["front", "back"] as const) {
    if (p.layers.some((l) => l.side === s && !l.hidden)) files.push({ name: `${n}-${s === "front" ? t("frente", "front") : t("costas", "back")}-4000px.png`, blob: await toBlob(await printFile(p, s)) });
    files.push({ name: `${n}-${t("maquete", "mockup")}-${s === "front" ? 1 : 2}.png`, blob: await snapshot(p, { w: 1400, h: 1400, yaw: s === "front" ? 0 : Math.PI }, "image/png") });
  }
  const text = specText(p, extra);
  files.push({ name: `${n}-${t("ficha", "spec")}.txt`, blob: new Blob([text], { type: "text/plain" }) });
  return { files, text };
}
export const addressText = (a: Address) => [a.name, a.phone, a.street, [a.city, a.country].filter(Boolean).join(", ")].filter(Boolean).join("\n");
export const orderLines = (o: Order) => [`${t("Pedido", "Order")} ${o.ref}`, `${o.qty} × ${o.title}, ${t("tamanho", "size")} ${o.size}`, "", t("Entregar a:", "Deliver to:"), addressText(o.address), ...(o.note ? ["", o.note] : [])];

const data = (b: Blob) => new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(f.result as string); f.readAsDataURL(b); });
async function small(id: string): Promise<string> {
  const b = await getAsset(id); if (!b) return "";
  const im = await createImageBitmap(b), k = Math.min(1, 800 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = im.width * k; c.height = im.height * k;
  const x = c.getContext("2d")!; x.fillStyle = "#e4e7ea"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return data(await toBlob(c, "image/jpeg", 0.82));
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Loja num só ficheiro HTML: abre em qualquer telemóvel e o pedido segue por WhatsApp. */
export async function storeHtml(b: Brand, products: Product[]): Promise<Blob> {
  const L = { size: t("Tamanho", "Size"), qty: t("Quantidade", "Quantity"), order: t("Encomendar por WhatsApp", "Order on WhatsApp"), hello: t("Olá! Quero encomendar:", "Hi! I'd like to order:"), name: t("O teu nome", "Your name"), addr: t("Morada de entrega", "Delivery address"), keep: t("(não apagues esta linha)", "(please keep this line)") };
  const cards = await Promise.all(products.map(async (p) => ({ p, imgs: (await Promise.all(p.images.slice(0, 3).map(small))).filter(Boolean) })));
  const json = JSON.stringify({ phone: b.phone.replace(/\D/g, ""), L, items: products.map((p) => ({ id: p.id, n: p.name, pr: money(p.price) })) }).replace(/</g, "\\u003c");
  const logo = b.logo ? await small(b.logo) : "";
  const html = `<!doctype html><html lang="${getLang()}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(b.name)}</title><style>
*{box-sizing:border-box;margin:0}body{font:16px/1.45 system-ui,sans-serif;color:#15171c;background:#fff;padding:0 16px 48px;max-width:1080px;margin:auto}header{padding:36px 0 28px;display:flex;gap:16px;align-items:center}header img{width:72px;height:72px;border-radius:50%;object-fit:cover}h1{font-size:30px;line-height:1.1}main{display:grid;gap:36px 20px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}.im{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;background:#e4e7ea}.im img{flex:0 0 100%;width:100%;aspect-ratio:1;object-fit:cover;scroll-snap-align:start}h2{font-size:18px;margin-top:12px}p{color:#565c66}b{display:block;margin:4px 0 10px}form{display:grid;grid-template-columns:1fr 84px;gap:8px}select,input,button{font:inherit;padding:11px;border:1px solid #c5cad0;border-radius:6px;background:#fff;color:inherit;min-width:0}.w{grid-column:1/-1}button{background:${esc(b.accent)};color:#fff;border:0;font-weight:700}</style>
<header>${logo ? `<img src="${logo}" alt="">` : ""}<div><h1>${esc(b.name)}</h1><p>${esc(b.tagline)}</p></div></header>${b.about ? `<p style="margin-bottom:28px">${esc(b.about)}</p>` : ""}<main>${cards.map(({ p, imgs }, i) => `<article><div class="im">${imgs.map((s) => `<img src="${s}" alt="${esc(p.name)}">`).join("")}</div><h2>${esc(p.name)}</h2><p>${esc(p.about)}</p><b>${esc(money(p.price))}</b><form data-i="${i}"><select name="s" aria-label="${L.size}">${p.sizes.map((s) => `<option>${esc(s)}</option>`).join("")}</select><input name="q" type="number" min="1" max="99" value="1" aria-label="${L.qty}"><input class="w" name="n" required placeholder="${L.name}"><input class="w" name="a" required placeholder="${L.addr}"><button class="w">${L.order}</button></form></article>`).join("")}</main>
<script>const D=${json};document.addEventListener("submit",e=>{e.preventDefault();const f=e.target,p=D.items[f.dataset.i],o={p:p.id,s:f.s.value,q:+f.q.value,n:f.n.value,a:f.a.value};const c=btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));const m=D.L.hello+"\\n"+o.q+" × "+p.n+" ("+o.s+") · "+p.pr+"\\n"+o.n+"\\n"+o.a+"\\n\\nALINHAVO:"+c+"\\n"+D.L.keep;location.href="https://wa.me/"+D.phone+"?text="+encodeURIComponent(m)})</script></html>`;
  return new Blob([html], { type: "text/html" });
}
export type Incoming = { product: string; size: string; qty: number; name: string; street: string };
/** Lê o código que a loja põe na mensagem. O preço nunca vem da mensagem. */
export function parseOrder(msg: string): Incoming | null {
  const m = msg.match(/ALINHAVO:([A-Za-z0-9+/=]+)/); if (!m) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)))) as Record<string, unknown>;
    const s = (v: unknown) => String(v ?? "").slice(0, 200);
    return { product: s(o.p), size: s(o.s), qty: Math.min(99, Math.max(1, Math.round(Number(o.q)) || 1)), name: s(o.n), street: s(o.a) };
  } catch { return null; }
}
export const sizesOf = (garment: string) => garmentById(garment).sizes;
