import { fontCss, fontReady, loadFont } from "./fonts";
import { fabricById, type Garment, type Seam } from "./garments";
import type { Side } from "./geometry";
import { SHAPES } from "./shapes";
import { cachedImage } from "./store";
import type { Design, Layer } from "./types";

const make = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const measure = make(1, 1).getContext("2d")!;
const TEXT_PX = 100, PAD = 26;

/** Tamanho natural da camada (sem escala), em unidades da peça. */
export function layerSize(l: Layer): { w: number; h: number } {
  if (l.type === "image") return l.ratio >= 1 ? { w: 260, h: 260 / l.ratio } : { w: 260 * l.ratio, h: 260 };
  if (l.type === "shape") return { w: 180, h: 180 };
  const lines = l.text.split("\n");
  measure.font = fontCss(l.font, TEXT_PX);
  const widths = lines.map((s) => measure.measureText(s || " ").width + s.length * l.spacing);
  const w = Math.max(...widths, 20) * 0.6, h = lines.length * TEXT_PX * l.line * 0.6 + 8;
  if (Math.abs(l.curve) < 3) return { w, h };
  const { r, ang } = arc(w, l.curve), half = Math.min(Math.PI, ang / 2);
  const out = r + h / 2;
  return { w: 2 * (half > Math.PI / 2 ? out : out * Math.sin(half)) + 6, h: out - (r - h / 2) * Math.cos(half) + 6 };
}
const arc = (w: number, curve: number) => { const ang = (Math.abs(curve) / 100) * Math.PI * 1.9; return { ang, r: w / ang }; };

function drawText(c: CanvasRenderingContext2D, l: Extract<Layer, { type: "text" }>) {
  const lines = l.text.split("\n"), size = TEXT_PX * 0.6, sp = l.spacing * 0.6;
  c.font = fontCss(l.font, size);
  c.textBaseline = "middle";
  c.lineJoin = "round";
  const put = (s: string, x: number, y: number) => { if (l.outlineOnly) { c.lineWidth = 2.2; c.strokeStyle = l.color; c.strokeText(s, x, y); } else { c.fillStyle = l.color; c.fillText(s, x, y); } };
  const lh = size * l.line, full = layerSize(l);
  if (Math.abs(l.curve) >= 3) {
    const flat = layerSize({ ...l, curve: 0 }), { r } = arc(flat.w, l.curve), dir = l.curve > 0 ? 1 : -1;
    const s = lines.join(" ");
    c.textAlign = "center";
    const total = c.measureText(s).width + sp * s.length;
    let a = -total / 2 / r;
    c.save();
    // o centro do arco fica de modo a que o texto ocupe a caixa
    c.translate(0, dir * (r + flat.h / 2 + 3 - full.h / 2));
    for (const ch of s) {
      const w = c.measureText(ch).width + sp;
      a += w / 2 / r;
      c.save(); c.rotate(dir * a); c.translate(0, -dir * r); put(ch, 0, 0); c.restore();
      a += w / 2 / r;
    }
    c.restore();
    return;
  }
  lines.forEach((s, i) => {
    const y = (i - (lines.length - 1) / 2) * lh + size * 0.04;
    const w = c.measureText(s).width + sp * s.length;
    let x = l.align === "left" ? -full.w / 2 : l.align === "right" ? full.w / 2 - w : -w / 2;
    c.textAlign = "left";
    if (!sp) return put(s, x, y);
    for (const ch of s) { put(ch, x, y); x += c.measureText(ch).width + sp; }
  });
}

const tint = (src: HTMLCanvasElement, color: string) => {
  const o = make(src.width, src.height), c = o.getContext("2d")!;
  c.drawImage(src, 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = color; c.fillRect(0, 0, o.width, o.height);
  return o;
};
/** Relevo: luz de cima à esquerda, sombra em baixo à direita, só dentro do desenho. */
function bevel(src: HTMLCanvasElement, d: number, power: number) {
  const o = make(src.width, src.height), c = o.getContext("2d")!;
  c.drawImage(src, 0, 0);
  for (const [col, s] of [["#ffffff", 1], ["#000000", -1]] as const) {
    const e = make(src.width, src.height), x = e.getContext("2d")!;
    x.drawImage(tint(src, col), 0, 0);
    x.globalCompositeOperation = "destination-out";
    x.filter = `blur(${d * 0.7}px)`;
    x.drawImage(src, s * d, s * d);
    x.filter = "none";
    c.globalCompositeOperation = "source-atop";
    c.globalAlpha = power;
    c.drawImage(e, 0, 0);
  }
  return o;
}
let grain: HTMLCanvasElement | null = null;
function grainTile() {
  if (grain) return grain;
  grain = make(256, 256);
  const c = grain.getContext("2d")!, im = c.createImageData(256, 256);
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < im.data.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = 128; im.data[i + 3] = rnd() * 255; }
  c.putImageData(im, 0, 0);
  return grain;
}

function applyEffect(src: HTMLCanvasElement, l: Layer, k: number): HTMLCanvasElement {
  const a = l.amount / 100, w = src.width, h = src.height;
  const out = make(w, h), c = out.getContext("2d")!;
  switch (l.effect) {
    case "none": return src;
    case "embroidery": {
      // fios inclinados: cada ponto tem um lado claro e outro escuro
      const step = Math.max(3, (1.5 + a * 2.6) * k * 0.9), tile = make(Math.ceil(step) * 4, Math.ceil(step) * 4), x = tile.getContext("2d")!, S = tile.width;
      for (let i = -4; i < 8; i++) {
        const p = (i * S) / 4;
        x.lineWidth = S / 9;
        x.strokeStyle = "rgba(255,255,255,.34)"; x.beginPath(); x.moveTo(p, S); x.lineTo(p + S, 0); x.stroke();
        x.strokeStyle = "rgba(0,0,0,.36)"; x.beginPath(); x.moveTo(p + S / 8, S); x.lineTo(p + S + S / 8, 0); x.stroke();
      }
      c.drawImage(src, 0, 0);
      c.globalCompositeOperation = "source-atop"; c.fillStyle = c.createPattern(tile, "repeat")!; c.fillRect(0, 0, w, h);
      return bevel(out, 1.7 * k, 0.55);
    }
    case "puff": return bevel(bevel(src, (1 + a * 4) * k, 0.5), (2 + a * 7) * k, 0.4);
    case "distressed": {
      c.drawImage(src, 0, 0);
      c.globalCompositeOperation = "destination-out";
      const n = make(w, h), x = n.getContext("2d")!;
      // ruído grosso + fino, com contraste alto = tinta estalada
      for (const [z, o] of [[1.1, 1], [3.7, 0.9], [9, 0.8]] as const) { x.save(); x.globalAlpha = o; x.scale(z * k * 0.5, z * k * 0.5); x.globalCompositeOperation = z === 1.1 ? "source-over" : "destination-in"; x.fillStyle = x.createPattern(grainTile(), "repeat")!; x.fillRect(0, 0, w, h); x.restore(); }
      const im = x.getImageData(0, 0, w, h), cut = 90 - a * 75;
      for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] > cut ? 255 : 0;
      x.putImageData(im, 0, 0);
      c.drawImage(n, 0, 0);
      return out;
    }
    case "halftone": {
      const cell = Math.max(3, (2 + a * 7) * k), sw = Math.ceil(w / cell), sh = Math.ceil(h / cell), sm = make(sw, sh), x = sm.getContext("2d")!;
      x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, w / cell, h / cell);
      const p = x.getImageData(0, 0, sw, sh).data;
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
        const q = (j * sw + i) * 4, al = p[q + 3] / 255; if (al < 0.05) continue;
        const lum = (p[q] * 0.3 + p[q + 1] * 0.59 + p[q + 2] * 0.11) / 255;
        c.fillStyle = `rgb(${p[q]},${p[q + 1]},${p[q + 2]})`;
        c.beginPath(); c.arc((i + 0.5) * cell, (j + 0.5) * cell, cell * 0.68 * Math.sqrt(al * (0.35 + 0.65 * (1 - Math.abs(lum - 0.5)))), 0, 7); c.fill();
      }
      return out;
    }
    case "outline": {
      const e = tint(src, l.accent), r = (1 + a * 7) * k;
      for (let i = 0; i < 28; i++) c.drawImage(e, r * Math.cos((i / 28) * 6.2832), r * Math.sin((i / 28) * 6.2832));
      c.drawImage(src, 0, 0); return out;
    }
    case "shadow": {
      const e = tint(src, l.accent), d = (1 + a * 10) * k;
      for (let i = Math.ceil(d); i > 0; i -= Math.max(1, k * 0.5)) c.drawImage(e, i, i);
      c.drawImage(src, 0, 0); return out;
    }
    case "glow": {
      const e = tint(src, l.accent);
      for (const b of [12, 6, 2.5]) { c.filter = `blur(${b * (0.4 + a) * k}px)`; c.drawImage(e, 0, 0); }
      c.filter = "none"; c.drawImage(src, 0, 0); return out;
    }
    case "foil": {
      const x = c.createLinearGradient(0, 0, w, h * 0.8);
      const stops = ["#fff", l.accent, "#fff", "#3b3b40", l.accent, "#fff", l.accent, "#2b2b30", "#fff"];
      stops.forEach((s, i) => x.addColorStop(i / (stops.length - 1), s));
      c.drawImage(src, 0, 0); c.globalCompositeOperation = "source-atop"; c.globalAlpha = 0.35 + a * 0.65; c.fillStyle = x; c.fillRect(0, 0, w, h);
      return bevel(out, 1.4 * k, 0.45);
    }
    case "mono": {
      c.drawImage(src, 0, 0);
      const im = c.getImageData(0, 0, w, h), d = im.data, [r, g, b] = [1, 3, 5].map((i) => parseInt(l.accent.slice(i, i + 2), 16));
      for (let i = 0; i < d.length; i += 4) { const v = Math.min(1, Math.max(0, ((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255 - 0.5) * (1 + a * 2) + 0.5)); d[i] = r * (1 - v) + 255 * v; d[i + 1] = g * (1 - v) + 255 * v; d[i + 2] = b * (1 - v) + 255 * v; }
      c.putImageData(im, 0, 0); return out;
    }
    case "glitch": {
      const d = (1 + a * 7) * k;
      c.globalAlpha = 0.85; c.drawImage(tint(src, "#00e5ff"), -d, 0); c.drawImage(tint(src, "#ff2a6d"), d, 0); c.globalAlpha = 1;
      for (let y = 0, i = 0; y < h; i++) { const s = (6 + ((i * 37) % 17)) * k; c.drawImage(src, 0, y, w, s, i % 5 === 2 ? d * 1.6 : 0, y, w, s); y += s; }
      return out;
    }
  }
}

const rasters = new Map<string, HTMLCanvasElement>();
let repaint: () => void = () => {};
export const onRepaint = (fn: () => void) => { repaint = fn; };

/** Desenho da camada em pixels, com efeitos. `null` enquanto a fonte ou a imagem não chegam. */
export function rasterize(l: Layer, density: number): HTMLCanvasElement | null {
  if (l.type === "text" && !fontReady(l.font, l.text)) { loadFont(l.font, l.text).then(repaint); return null; }
  const img = l.type === "image" ? cachedImage(l.asset, repaint) : null;
  if (l.type === "image" && !img) return null;
  const k = Math.min(16, Math.max(1.5, Math.ceil(density * l.scale * 2) / 2));
  const key = JSON.stringify([l.type, l.effect, l.amount, l.color, l.accent, k, l.type === "text" ? [l.text, l.font, l.spacing, l.line, l.curve, l.align, l.outlineOnly] : l.type === "shape" ? l.shape : l.asset]);
  const hit = rasters.get(key);
  if (hit) { rasters.delete(key); rasters.set(key, hit); return hit; }
  const { w, h } = layerSize(l), cv = make((w + PAD * 2) * k, (h + PAD * 2) * k), c = cv.getContext("2d")!;
  c.setTransform(k, 0, 0, k, cv.width / 2, cv.height / 2);
  if (l.type === "text") drawText(c, l);
  else if (l.type === "image") { c.imageSmoothingQuality = "high"; c.drawImage(img!, -w / 2, -h / 2, w, h); }
  else { c.translate(-w / 2, -h / 2); c.scale(w / 100, h / 100); c.fillStyle = l.color; c.fill(new Path2D(SHAPES[l.shape] ?? SHAPES.star5), "evenodd"); }
  const out = applyEffect(cv, l, k);
  rasters.set(key, out);
  while (rasters.size > 40) rasters.delete(rasters.keys().next().value!);
  return out;
}

/** Devolve false se alguma camada ainda não estava pronta. */
export function drawLayers(c: CanvasRenderingContext2D, layers: Layer[], side: Side, density: number): boolean {
  let ok = true;
  for (const l of layers) {
    if (l.hidden || l.side !== side) continue;
    const r = rasterize(l, density);
    if (!r) { ok = false; continue; }
    const { w, h } = layerSize(l);
    c.save();
    c.translate(l.x, l.y); c.rotate((l.rot * Math.PI) / 180); c.scale(l.flip ? -l.scale : l.scale, l.scale);
    c.globalAlpha = l.opacity; c.globalCompositeOperation = l.blend; c.imageSmoothingQuality = "high";
    c.drawImage(r, -w / 2 - PAD, -h / 2 - PAD, w + PAD * 2, h + PAD * 2);
    c.restore();
  }
  return ok;
}

export function whenReady(layers: Layer[]): Promise<void> {
  return Promise.all(layers.filter((l) => !l.hidden).map((l) => l.type === "text" ? loadFont(l.font, l.text) : l.type === "image" ? new Promise<void>((r) => { if (cachedImage(l.asset, () => r())) r(); setTimeout(r, 8000); }) : undefined)).then(() => undefined);
}

const luma = (hex: string) => (parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11) / 255;

function drawSeam(c: CanvasRenderingContext2D, s: Seam, dark: boolean, bump: boolean) {
  const p = new Path2D(s.d), ink = (a: number) => (bump ? `rgba(0,0,0,${a * 1.6})` : dark ? `rgba(255,255,255,${a * 0.42})` : `rgba(20,22,30,${a})`);
  const shade = (a: number) => (bump ? `rgba(0,0,0,${a * 1.6})` : `rgba(0,0,0,${dark ? a * 1.6 : a})`);
  c.save();
  c.lineCap = "round"; c.lineJoin = "round";
  switch (s.kind ?? "seam") {
    case "seam":
      c.strokeStyle = shade(0.1); c.lineWidth = (s.w ?? 2) + 6; c.stroke(p);
      c.strokeStyle = shade(bump ? 0.42 : 0.24); c.lineWidth = s.w ?? 2; c.stroke(p); break;
    case "stitch":
      if (s.w) { c.strokeStyle = shade(0.05); c.lineWidth = s.w; c.stroke(p); }
      c.setLineDash([5, 3.4]); c.lineCap = "butt"; c.strokeStyle = ink(0.4); c.lineWidth = 1.5; c.stroke(p);
      c.translate(0, -5); c.stroke(p); break;
    case "patch":
      c.fillStyle = bump ? "rgba(255,255,255,.5)" : "rgba(255,255,255,.03)"; c.fill(p);
      c.strokeStyle = shade(0.12); c.lineWidth = 8; c.stroke(p); c.strokeStyle = shade(bump ? 0.5 : 0.28); c.lineWidth = 1.8; c.stroke(p);
      c.save(); c.clip(p); c.setLineDash([5, 3.4]); c.strokeStyle = ink(0.45); c.lineWidth = 13; c.lineCap = "butt";
      c.globalAlpha = 0.18; c.stroke(p); c.restore(); break;
    case "fill": c.fillStyle = shade(0.3); c.fill(p); break;
    case "zip":
      c.lineCap = "butt"; c.strokeStyle = shade(0.35); c.lineWidth = (s.w ?? 14) + 12; c.stroke(p);
      c.strokeStyle = bump ? "#000" : "#2a2c30"; c.lineWidth = s.w ?? 14; c.stroke(p);
      c.setLineDash([3, 3]); c.strokeStyle = bump ? "#fff" : "#c9ccd1"; c.lineWidth = (s.w ?? 14) * 0.6; c.stroke(p); break;
    case "rib": {
      const tile = make(12, 12), x = tile.getContext("2d")!;
      x.fillStyle = shade(0.05); x.fillRect(0, 0, 12, 12); x.fillStyle = shade(bump ? 0.3 : 0.09); x.fillRect(0, 0, 4, 12);
      const pat = c.createPattern(tile, "repeat")!;
      pat.setTransform(new DOMMatrix().scale(0.62));
      if (s.w) { c.lineCap = "butt"; c.strokeStyle = pat; c.lineWidth = s.w; c.stroke(p); c.strokeStyle = shade(0.4); c.lineWidth = s.w + 3; c.globalCompositeOperation = "destination-over"; }
      else { c.fillStyle = pat; c.fill(p); } break;
    }
  }
  c.restore();
}

let weave: HTMLCanvasElement | null = null;
function weaveTile() {
  if (weave) return weave;
  weave = make(256, 256);
  const c = weave.getContext("2d")!, im = c.createImageData(256, 256);
  let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const v = 128 + (((x >> 1) + (y >> 1)) % 2 ? 34 : -34) + (rnd() - 0.5) * 90, i = (y * 256 + x) * 4;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255;
  }
  c.putImageData(im, 0, 0);
  return weave;
}

/** Tecido + costuras + estampa: a textura que veste o modelo 3D e a vista plana. */
export function paintSide(c: CanvasRenderingContext2D, g: Garment, d: Design, side: Side, overlay?: (c: CanvasRenderingContext2D) => void, flat = false): boolean {
  const S = c.canvas.width, k = S / 1000;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
  c.fillStyle = d.color; c.fillRect(0, 0, S, S);
  const fab = fabricById(d.fabric);
  c.save(); c.globalAlpha = 0.05 * fab.weave; c.globalCompositeOperation = "overlay";
  const pat = c.createPattern(weaveTile(), "repeat")!; c.fillStyle = pat; c.fillRect(0, 0, S, S); c.restore();
  c.setTransform(k, 0, 0, k, 0, 0);
  const dark = luma(d.color) < 0.4;
  for (const s of side === "front" ? g.seamsFront : g.seamsBack) if (flat || !s.flat) drawSeam(c, s, dark, false);
  const ok = drawLayers(c, d.layers, side, k);
  overlay?.(c);
  return ok;
}

export function paintBump(c: CanvasRenderingContext2D, g: Garment, d: Design, side: Side) {
  const S = c.canvas.width, k = S / 1000;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  c.fillStyle = "#8a8a8a"; c.fillRect(0, 0, S, S);
  c.globalAlpha = Math.min(0.5, 0.16 * fabricById(d.fabric).weave); c.fillStyle = c.createPattern(weaveTile(), "repeat")!; c.fillRect(0, 0, S, S); c.globalAlpha = 1;
  c.setTransform(k, 0, 0, k, 0, 0);
  for (const s of side === "front" ? g.seamsFront : g.seamsBack) if (!s.flat) drawSeam(c, s, false, true);
  for (const l of d.layers) {
    if (l.hidden || l.side !== side || (l.effect !== "embroidery" && l.effect !== "puff")) continue;
    const r = rasterize(l, k); if (!r) continue;
    const { w, h } = layerSize(l);
    c.save(); c.translate(l.x, l.y); c.rotate((l.rot * Math.PI) / 180); c.scale(l.flip ? -l.scale : l.scale, l.scale);
    if (l.effect === "puff") c.filter = "blur(2px)";
    c.drawImage(tint(r, "#ffffff"), -w / 2 - PAD, -h / 2 - PAD, w + PAD * 2, h + PAD * 2); c.restore();
  }
}

/** Ficheiro para a gráfica: só a estampa, fundo transparente. */
export async function printFile(d: Design, side: Side, px = 4000): Promise<HTMLCanvasElement> {
  await whenReady(d.layers);
  const c = make(px, px), x = c.getContext("2d")!;
  x.scale(px / 1000, px / 1000);
  drawLayers(x, d.layers, side, px / 1000);
  return c;
}

export function hitLayer(layers: Layer[], side: Side, x: number, y: number): Layer | undefined {
  return [...layers].reverse().find((l) => {
    if (l.side !== side || l.hidden || l.locked) return false;
    const a = (-l.rot * Math.PI) / 180, dx = x - l.x, dy = y - l.y, { w, h } = layerSize(l), pad = 14;
    return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) < (w * l.scale) / 2 + pad && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) < (h * l.scale) / 2 + pad;
  });
}
