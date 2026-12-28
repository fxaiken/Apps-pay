import { garmentById, fabricById } from "./garments";
import { getLang, t } from "./i18n";
import { getState, saveAsset, uid } from "./store";
import type { Brand, Design, ImageLayer, Layer, ShapeLayer, TextLayer } from "./types";

/** Câmbios indicativos, só para a sugestão inicial de custo. O custo real escreve-o o utilizador. */
export const CURRENCIES: Record<string, number> = { MZN: 64, USD: 1, EUR: 0.9, ZAR: 18, BRL: 5.5, AOA: 910 };
export const money = (v: number) => new Intl.NumberFormat(getLang() === "pt" ? "pt-PT" : "en", { style: "currency", currency: getState().settings.currency, maximumFractionDigits: v % 1 ? 2 : 0 }).format(v);
export const estimateCost = (d: Design) => {
  const usd = garmentById(d.garment).cost + fabricById(d.fabric).add + (d.layers.some((l) => l.side === "back" && !l.hidden) ? 3 : 0) + d.layers.filter((l) => l.effect === "embroidery" && !l.hidden).length * 2.5;
  const v = usd * (CURRENCIES[getState().settings.currency] ?? 1);
  return v > 100 ? Math.round(v / 10) * 10 : Math.round(v * 2) / 2;
};
export const day = (ts: number) => { const d = new Date(ts), n = new Date(); return d.toDateString() === n.toDateString() ? t("Hoje", "Today") : d.toLocaleDateString(getLang() === "pt" ? "pt-PT" : "en-GB", { day: "numeric", month: "long" }); };
export const slug = (s: string) => s.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "alinhavo";
export const toBlob = (c: HTMLCanvasElement, type = "image/png", q = 0.92) => new Promise<Blob>((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error("toBlob"))), type, q));

const base = (d: Design, side: "front" | "back") => {
  const p = garmentById(d.garment).print;
  return { id: uid(), side, x: side === "front" ? p.x : 500, y: p.y - (p.h > 250 ? 30 : 0), rot: 0, opacity: 1, blend: "source-over" as const, flip: false, hidden: false, locked: false, effect: "none" as const, amount: 50, color: pickInk(d.color), accent: "#e8431f" };
};
export const pickInk = (hex: string) => (parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11 < 120 ? "#f4f4f2" : "#17181a");
const fit = (d: Design, w: number) => Math.min(1.4, (garmentById(d.garment).print.w * 0.8) / w);
export const newText = (d: Design, side: "front" | "back"): TextLayer => ({ ...base(d, side), type: "text", text: t("A TUA MARCA", "YOUR BRAND"), font: "Anton", spacing: 0, line: 1.1, curve: 0, align: "center", outlineOnly: false, scale: fit(d, 300) });
export const newShape = (d: Design, side: "front" | "back", shape: string): ShapeLayer => ({ ...base(d, side), type: "shape", shape, scale: fit(d, 200) });
export const newImage = (d: Design, side: "front" | "back", asset: string, ratio: number): ImageLayer => ({ ...base(d, side), type: "image", asset, ratio, scale: fit(d, 260) });

export async function decode(b: Blob, max = 2048): Promise<HTMLCanvasElement> {
  const im = await createImageBitmap(b), k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas");
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height); im.close();
  return c;
}
/** Guarda uma imagem já reduzida e devolve o id e a proporção. */
export async function importImage(b: Blob, max = 2048) {
  const c = await decode(b, max), jpg = b.type === "image/jpeg";
  return { asset: await saveAsset(await toBlob(c, jpg ? "image/jpeg" : "image/png")), ratio: c.width / c.height };
}

/** Tira o fundo liso: inunda a partir das margens e suaviza a transição. Depois corta as sobras. */
export function cutBackground(src: HTMLCanvasElement, tol = 38): HTMLCanvasElement {
  const { width: w, height: h } = src, x = src.getContext("2d")!, im = x.getImageData(0, 0, w, h), d = im.data;
  let r = 0, g = 0, b = 0, n = 0;
  for (const [cx, cy] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2], [w >> 1, 1], [1, h >> 1], [w - 2, h >> 1]]) { const i = (cy * w + cx) * 4; if (d[i + 3] < 20) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  if (n) {
    r /= n; g /= n; b /= n;
    const dist = (i: number) => Math.hypot(d[i] - r, d[i + 1] - g, d[i + 2] - b), seen = new Uint8Array(w * h), q = new Int32Array(w * h);
    let a = 0, z = 0;
    const push = (p: number) => { if (!seen[p]) { seen[p] = 1; if (dist(p * 4) < tol * 2) q[z++] = p; } };
    for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i); } for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1); }
    while (a < z) {
      const p = q[a++], i = p * 4, e = dist(i);
      d[i + 3] = e < tol ? 0 : Math.min(d[i + 3], ((e - tol) / tol) * 255);
      if (e < tol) { const px = p % w; if (px) push(p - 1); if (px < w - 1) push(p + 1); if (p >= w) push(p - w); if (p < w * (h - 1)) push(p + w); }
    }
  }
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 12) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  if (x1 <= x0 || y1 <= y0) throw new Error("empty");
  const o = document.createElement("canvas"); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext("2d")!.putImageData(im, -x0, -y0, x0, y0, o.width, o.height);
  return o;
}

export const layerName = (l: Layer) => (l.type === "text" ? l.text.replace(/\n/g, " ") : l.type === "shape" ? t("Forma", "Shape") : t("Imagem", "Image"));
export const currentBrand = (): Brand | undefined => { const s = getState(); return s.brands.find((b) => b.id === s.settings.brand) ?? s.brands[0]; };
export const orderRef = () => { const a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint8Array(6)); return "AL-" + [...r].map((x) => a[x % a.length]).join(""); };
