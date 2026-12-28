// Página de desenvolvimento usada por scripts/thumbs.mjs para desenhar as miniaturas das peças.
import "./fonts";
import { blank, GARMENTS } from "./garments";
import { snapshot } from "./viewer";
import { fromTemplate, TEMPLATES } from "./templates";
import type { Design } from "./types";

const toData = (b: Blob) => new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(f.result as string); f.readAsDataURL(b); });
Object.assign(window, {
  templates: TEMPLATES.map((m) => ({ id: m.id, d: fromTemplate(m) })),
  blanks: GARMENTS.map(blank),
  shoot: async (d: Design, yaw: number, size: number, pitch = 0) => toData(await snapshot(d, { w: size, h: size, yaw, pitch, zoom: 1.02 })),
});
document.title = "ready";
