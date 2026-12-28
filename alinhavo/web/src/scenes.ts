import { stage, type Shot } from "./viewer";
import type { Design } from "./types";
import { toBlob } from "./util";

export type Scene = { id: string; name: [string, string]; ai: string; css: string; paint: (c: CanvasRenderingContext2D, w: number, h: number) => void; dark?: boolean };
let tile: HTMLCanvasElement | null = null;
function speckle(c: CanvasRenderingContext2D, w: number, h: number, a: number, k = 1) {
  if (!tile) {
    tile = document.createElement("canvas"); tile.width = tile.height = 256; const x = tile.getContext("2d")!, im = x.createImageData(256, 256); let s = 3;
    for (let i = 0; i < im.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s % 256; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0);
  }
  c.save(); c.globalAlpha = a; c.globalCompositeOperation = "overlay"; c.scale(k, k); c.fillStyle = c.createPattern(tile, "repeat")!; c.fillRect(0, 0, w / k, h / k); c.restore();
}
const lin = (c: CanvasRenderingContext2D, h: number, s: [number, string][]) => { const g = c.createLinearGradient(0, 0, 0, h); s.forEach(([o, k]) => g.addColorStop(o, k)); return g; };
const rad = (c: CanvasRenderingContext2D, x: number, y: number, r: number, a: string, b: string) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
const studio = (top: string, mid: string, floor: string): Scene["paint"] => (c, w, h) => { c.fillStyle = lin(c, h, [[0, top], [0.7, mid], [0.86, floor], [1, mid]]); c.fillRect(0, 0, w, h); c.fillStyle = rad(c, w * 0.35, h * 0.3, h * 0.6, "rgba(255,255,255,.35)", "rgba(255,255,255,0)"); c.fillRect(0, 0, w, h); };

export const SCENES: Scene[] = [
  { id: "studio", name: ["Estúdio claro", "Light studio"], ai: "seamless light grey studio backdrop, soft daylight", css: "linear-gradient(#e9ecee,#cfd4d8 75%,#e0e4e7)", paint: studio("#eceff1", "#d3d8dc", "#e4e8ea") },
  { id: "spot", name: ["Foco escuro", "Dark spotlight"], ai: "dark studio, single hard spotlight, deep shadows", css: "radial-gradient(circle at 50% 40%,#5a6068,#0d0f12 75%)", dark: true, paint: (c, w, h) => { c.fillStyle = "#0c0e11"; c.fillRect(0, 0, w, h); c.fillStyle = rad(c, w / 2, h * 0.42, h * 0.52, "#666d76", "rgba(12,14,17,0)"); c.fillRect(0, 0, w, h); speckle(c, w, h, 0.12); } },
  { id: "concrete", name: ["Betão", "Concrete"], ai: "raw concrete wall in an underground car park, overcast light", css: "linear-gradient(#8f959a 49%,#7b8186 50%,#8b9196)", paint: (c, w, h) => { c.fillStyle = lin(c, h, [[0, "#9aa0a4"], [1, "#7d8388"]]); c.fillRect(0, 0, w, h); speckle(c, w, h, 0.22, 7); speckle(c, w, h, 0.18, 1.5); c.strokeStyle = "rgba(20,24,28,.28)"; c.lineWidth = w / 300; for (const y of [0.33, 0.72]) { c.beginPath(); c.moveTo(0, h * y); c.lineTo(w, h * y); c.stroke(); } for (const x of [0.26, 0.77]) { c.beginPath(); c.moveTo(w * x, 0); c.lineTo(w * x, h); c.stroke(); } c.fillStyle = "rgba(20,24,28,.4)"; for (const x of [0.12, 0.4, 0.63, 0.9]) for (const y of [0.16, 0.52, 0.88]) { c.beginPath(); c.arc(w * x, h * y, w / 130, 0, 7); c.fill(); } } },
  { id: "sunset", name: ["Pôr do sol", "Sunset"], ai: "rooftop at golden hour, warm low sun, city skyline out of focus", css: "linear-gradient(#3b3f73,#d9698a 45%,#f7b267)", paint: (c, w, h) => { c.fillStyle = lin(c, h, [[0, "#39407a"], [0.42, "#cf6688"], [0.68, "#f5a869"], [1, "#6b3a52"]]); c.fillRect(0, 0, w, h); c.fillStyle = rad(c, w * 0.7, h * 0.66, h * 0.32, "rgba(255,236,190,.9)", "rgba(255,200,130,0)"); c.fillRect(0, 0, w, h); speckle(c, w, h, 0.06); } },
  { id: "sea", name: ["Azul-mar", "Sea blue"], ai: "beach on the Indian Ocean, turquoise water, bright morning", css: "linear-gradient(#bfe3ea,#5fb0c4 60%,#e8dcc0 61%)", paint: (c, w, h) => { c.fillStyle = lin(c, h, [[0, "#d5edf0"], [0.55, "#8fcbd8"], [0.56, "#3d9ab3"], [0.78, "#62b7c6"], [0.8, "#f0e6cf"], [1, "#d8c7a0"]]); c.fillRect(0, 0, w, h); speckle(c, w, h, 0.1); } },
  { id: "grid", name: ["Mesa de corte", "Cutting mat"], ai: "flat lay on a green tailor's cutting mat with scissors and thread", css: "repeating-linear-gradient(90deg,#1f5a4a 0 11px,#4c8474 11px 12px)", dark: true, paint: (c, w, h) => { c.fillStyle = "#1d5647"; c.fillRect(0, 0, w, h); const s = w / 36; for (let i = 0; i < 80; i++) { c.strokeStyle = i % 5 ? "rgba(220,240,225,.14)" : "rgba(220,240,225,.42)"; c.lineWidth = w / 900; c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, h); c.moveTo(0, i * s); c.lineTo(w, i * s); c.stroke(); } speckle(c, w, h, 0.12); } },
  { id: "red", name: ["Papel vermelho", "Red paper"], ai: "bold red paper backdrop, direct flash photography", css: "linear-gradient(#d23c22,#b32c17)", paint: studio("#dc4327", "#bb3019", "#cf3b21") },
  { id: "lime", name: ["Papel lima", "Lime paper"], ai: "acid lime paper backdrop, direct flash photography", css: "linear-gradient(#d8f24a,#bcd72f)", paint: studio("#def55a", "#c0da36", "#d3ec4b") },
];
export type Backdrop = Scene["paint"];
export const imageBackdrop = (im: CanvasImageSource & { width: number; height: number }): Backdrop => (c, w, h) => { const k = Math.max(w / im.width, h / im.height); c.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k); };

export type Pose = "front" | "back" | "angle" | "both";
const HALF = Math.PI;
/** Sombra da peça na parede + peça. */
function put(c: CanvasRenderingContext2D, src: CanvasImageSource, x: number, y: number, w: number, h: number) {
  c.save(); c.shadowColor = "rgba(8,10,16,.5)"; c.shadowBlur = w * 0.06; c.shadowOffsetX = w * 0.022; c.shadowOffsetY = w * 0.035; c.drawImage(src, x, y, w, h); c.restore();
}

export async function still(designs: Design[], bg: Backdrop, pose: Pose, w: number, h: number): Promise<Blob> {
  const out = document.createElement("canvas"); out.width = w; out.height = h; const c = out.getContext("2d")!;
  bg(c, w, h);
  const shots: { d: Design; s: Partial<Shot> }[] = designs.flatMap((d) => pose === "both" ? [{ d, s: { yaw: HALF } }, { d, s: { yaw: 0 } }] : [{ d, s: { yaw: pose === "back" ? HALF : pose === "angle" ? -0.62 : 0, pitch: pose === "angle" ? 0.1 : 0 } }]);
  const n = shots.length, size = Math.min(w * (n === 1 ? 0.98 : n === 2 ? 0.7 : 0.58), h * 0.92), px = Math.min(1600, Math.round(size));
  for (let i = 0; i < n; i++) {
    const st = await stage(shots[i].d);
    try {
      const f = i / Math.max(1, n - 1), x = n === 1 ? w / 2 : w * (0.32 + 0.36 * f), y = n === 1 ? h / 2 : h * (0.36 + 0.28 * f);
      put(c, st.frame({ w: px, h: px, ...shots[i].s }), x - size / 2, y - size / 2, size, size);
    } finally { st.dispose(); }
  }
  return toBlob(out, "image/jpeg", 0.93);
}

export type Motion = "spin" | "sway" | "reveal";
export const videoSupported = () => typeof MediaRecorder !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;
export async function turntable(d: Design, bg: Backdrop, motion: Motion, w: number, h: number, secs: number, progress: (p: number) => void, alive: () => boolean): Promise<Blob> {
  const out = document.createElement("canvas"); out.width = w; out.height = h; const c = out.getContext("2d")!, back = document.createElement("canvas"); back.width = w; back.height = h; bg(back.getContext("2d")!, w, h);
  const type = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
  const st = await stage(d), size = Math.round(Math.min(w * 1.02, h * 0.8));
  const draw = (p: number) => {
    const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
    const s = motion === "spin" ? { yaw: p * Math.PI * 2, zoom: 1 } : motion === "sway" ? { yaw: Math.sin(p * Math.PI * 2) * 0.7, pitch: Math.sin(p * Math.PI * 4) * 0.05, zoom: 1 } : { yaw: (1 - e) * Math.PI, zoom: 1.7 - 0.7 * e };
    c.drawImage(back, 0, 0); put(c, st.frame({ w: size, h: size, ...s }), (w - size) / 2, (h - size) / 2, size, size);
  };
  try {
    draw(0);
    const rec = new MediaRecorder(out.captureStream(30), { mimeType: type, videoBitsPerSecond: 7_000_000 }), chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((r) => { rec.onstop = () => r(); });
    rec.start(500); const t0 = performance.now();
    await new Promise<void>((r) => { const f = () => { const p = Math.min(1, (performance.now() - t0) / (secs * 1000)); draw(p); progress(p); if (p < 1 && alive()) requestAnimationFrame(f); else r(); }; f(); });
    rec.stop(); await stopped;
    return new Blob(chunks, { type: type.split(";")[0] });
  } finally { st.dispose(); }
}
