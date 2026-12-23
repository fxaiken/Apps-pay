import type { Entity, Index } from "./types.ts";

export const W = 1090, H = 1600;
/** 100 unidades do esquema equivalem a cerca de 1 km no jogo. */
export const UNITS_PER_KM = 100;
export interface Pin { e: Entity; x: number; y: number; exact: boolean }

/** Pinos em espiral à volta do centro do bairro; só são exatos quando a administração definiu a posição. */
export function pins(list: Entity[], ix: Index): Pin[] {
  const n = new Map<string, number>();
  const out: Pin[] = [];
  for (const e of list) {
    if (e.xy) { out.push({ e, x: e.xy[0], y: e.xy[1], exact: true }); continue; }
    const r = e.region ? ix.region.get(e.region) : undefined;
    if (!r) continue;
    const i = n.get(r.id) ?? 0; n.set(r.id, i + 1);
    const a = i * 2.39996, d = 3.6 * Math.sqrt(i);
    out.push({ e, x: r.x + Math.cos(a) * d, y: r.y + Math.sin(a) * d, exact: false });
  }
  return out;
}
export interface Cluster { x: number; y: number; pins: Pin[] }
export function cluster(list: Pin[], size: number): Cluster[] {
  const out: Cluster[] = [];
  for (const p of list) {
    const c = out.find((k) => Math.hypot(k.x - p.x, k.y - p.y) < size);
    if (!c) { out.push({ x: p.x, y: p.y, pins: [p] }); continue; }
    c.pins.push(p);
    c.x += (p.x - c.x) / c.pins.length; c.y += (p.y - c.y) / c.pins.length;
  }
  return out;
}
/** Ordem por vizinho mais próximo. Distância em linha reta, só entre bairros. */
export function route(list: Pin[]) {
  const left = [...list]; const order: Pin[] = []; let total = 0;
  while (left.length) {
    const from = order.at(-1);
    let k = 0;
    if (from) for (let i = 1; i < left.length; i++) if (dist(from, left[i]) < dist(from, left[k])) k = i;
    const nx = left.splice(k, 1)[0];
    if (from) total += dist(from, nx);
    order.push(nx);
  }
  return { order, km: total / UNITS_PER_KM };
}
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
