// Página de desenvolvimento usada por scripts/thumbs.mjs para desenhar as miniaturas das peças.
import "./fonts";
import { GARMENTS } from "./garments";
import { snapshot } from "./viewer";
import { fromTemplate, TEMPLATES } from "./templates";
import type { Design } from "./types";

const toData = (b: Blob) => new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(f.result as string); f.readAsDataURL(b); });
Object.assign(window, {
  templates: TEMPLATES.map((m) => ({ id: m.id, d: fromTemplate(m) })),
  ids: GARMENTS.map((g) => g.id),
  shoot: async (d: Design, yaw: number, size: number) => toData(await snapshot(d, { w: size, h: size, yaw, zoom: 1.02 })),
});
document.title = "ready";
Object.assign(window, { shootAt: async (d: Design, yaw: number, pitch: number) => toData(await snapshot(d, { w: 330, h: 330, yaw, pitch })) });
