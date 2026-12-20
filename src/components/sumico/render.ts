// Desenho em canvas, partilhado pelo modo de 1 jogador e pelo multijogador.

import { RADII, WORLD, type City, type Item, type Vec } from "./engine";

export interface SceneActor extends Vec {
  role: "cacador" | "fugitivo";
  /** Texto curto dentro do círculo ("!" / "?"). */
  label?: string;
  /** Nome por cima (multijogador). */
  name?: string;
  /** Posição aproximada do radar: desenha-se como alvo a piscar. */
  ghost?: boolean;
  /** Caçador a perseguir (realça o raio de visão). */
  alert?: boolean;
}

export interface Scene {
  city: City;
  items: Item[];
  zone: { cx: number; cy: number; r: number } | null;
  visionRange: number;
  me: Vec & { role: "cacador" | "fugitivo" | "espectador"; disguised: boolean; hidden: boolean; frozen?: boolean };
  actors: SceneActor[];
  pingFx: { x: number; y: number; age: number } | null;
  /** Mostrar o raio de visão dos caçadores visíveis. */
  showHunterVision: boolean;
}

export interface Stick {
  origin: Vec;
  cur: Vec;
}

const HUNTER = "#ff5252";
const HIDER = "#a8c7fa";
const DISGUISE = "#b388ff";

export function drawScene(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, s: Scene, stick: Stick | null, time: number) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const zoom = Math.max(0.75, Math.min(1.4, Math.min(w, h) / 520));
  const p = s.me;
  const camX = Math.max(w / 2 / zoom, Math.min(WORLD - w / 2 / zoom, p.x));
  const camY = Math.max(h / 2 / zoom, Math.min(WORLD - h / 2 / zoom, p.y));
  const { city } = s;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#0e0f13";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  // ruas
  ctx.fillStyle = "#2a2d35";
  ctx.fillRect(0, 0, WORLD, WORLD);
  ctx.strokeStyle = "rgba(255,255,255,.08)";
  ctx.setLineDash([14, 14]);
  ctx.lineWidth = 2;
  for (let k = 0; k <= WORLD; k += 200) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k, WORLD);
    ctx.moveTo(0, k);
    ctx.lineTo(WORLD, k);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // parques e arbustos
  for (const pk of city.parks) {
    ctx.fillStyle = "#1d3b2a";
    roundRect(ctx, pk.x, pk.y, pk.w, pk.h, 10);
    ctx.fill();
  }
  for (const b of city.bushes) {
    ctx.fillStyle = "#2e6b40";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3c8752";
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.25, b.y - b.r * 0.25, b.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // prédios
  for (const b of city.buildings) {
    ctx.fillStyle = "#1a1c22";
    roundRect(ctx, b.x + 4, b.y + 6, b.w, b.h, 6);
    ctx.fill();
    ctx.fillStyle = "#3b404c";
    roundRect(ctx, b.x, b.y, b.w, b.h, 6);
    ctx.fill();
    ctx.fillStyle = "#454b59";
    roundRect(ctx, b.x + 10, b.y + 10, b.w - 20, b.h - 20, 4);
    ctx.fill();
  }

  // itens
  for (const it of s.items) {
    if (it.taken) continue;
    const bob = Math.sin(time * 4 + it.x) * 2;
    if (it.kind === "moeda") {
      ctx.fillStyle = "#ffca28";
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = DISGUISE;
      ctx.beginPath();
      ctx.moveTo(it.x, it.y - 9 + bob);
      ctx.lineTo(it.x + 8, it.y + bob);
      ctx.lineTo(it.x, it.y + 9 + bob);
      ctx.lineTo(it.x - 8, it.y + bob);
      ctx.closePath();
      ctx.fill();
    }
  }

  // raio de visão (caçadores visíveis, ou o meu se sou caçador)
  if (s.showHunterVision) {
    for (const a of s.actors) {
      if (a.role !== "cacador" || a.ghost) continue;
      ctx.fillStyle = a.alert ? "rgba(255,82,82,.16)" : "rgba(255,82,82,.07)";
      ctx.beginPath();
      ctx.arc(a.x, a.y, s.visionRange, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (p.role === "cacador") {
    ctx.fillStyle = "rgba(255,82,82,.08)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, s.visionRange, 0, Math.PI * 2);
    ctx.fill();
  }

  // outras personagens
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const a of s.actors) {
    const color = a.role === "cacador" ? HUNTER : HIDER;
    const r = a.role === "cacador" ? RADII.HUNTER_R : RADII.PLAYER_R;
    if (a.ghost) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 6);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.4 + 0.5 * pulse;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(a.x, a.y, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(a.x, a.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (a.label) {
        ctx.fillStyle = "#fff";
        ctx.font = "bold 12px sans-serif";
        ctx.fillText(a.label, a.x, a.y + 1);
      }
    }
    if (a.name) {
      ctx.font = "600 11px sans-serif";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,.7)";
      const label = a.ghost ? `${a.name} (radar)` : a.name;
      ctx.strokeText(label, a.x, a.y - r - 10);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, a.x, a.y - r - 10);
    }
  }

  // pulso do radar
  if (s.pingFx) {
    const a = s.pingFx.age;
    ctx.strokeStyle = `rgba(255,82,82,${Math.max(0, 1 - a / 2.5)})`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(s.pingFx.x, s.pingFx.y, ((a * 120 + i * 40) % 160) + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // eu
  if (p.role !== "espectador") {
    const hunter = p.role === "cacador";
    ctx.globalAlpha = p.disguised ? 0.45 : p.hidden ? 0.6 : 1;
    ctx.fillStyle = hunter ? "rgba(255,82,82,.3)" : "rgba(168,199,250,.25)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, RADII.PLAYER_R + 6 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hunter ? HUNTER : p.disguised ? DISGUISE : HIDER;
    ctx.beginPath();
    ctx.arc(p.x, p.y, hunter ? RADII.HUNTER_R : RADII.PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hunter ? "#5c0011" : "#062e6f";
    ctx.fillRect(p.x - 6, p.y - 3, 12, 4);
    ctx.globalAlpha = 1;
  }

  // zona segura: escurece o exterior
  if (s.zone) {
    ctx.fillStyle = "rgba(120,0,40,.32)";
    ctx.beginPath();
    ctx.rect(-50, -50, WORLD + 100, WORLD + 100);
    ctx.arc(s.zone.cx, s.zone.cy, s.zone.r, 0, Math.PI * 2, true);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.7)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.zone.cx, s.zone.cy, s.zone.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // seta para o centro da zona quando estou fora (só fugitivos)
  if (s.zone && p.role === "fugitivo" && Math.hypot(p.x - s.zone.cx, p.y - s.zone.cy) > s.zone.r) {
    const ang = Math.atan2(s.zone.cy - p.y, s.zone.cx - p.x);
    const sx = w / 2 + (p.x - camX) * zoom;
    const sy = h / 2 + (p.y - camY) * zoom;
    ctx.save();
    ctx.translate(sx + Math.cos(ang) * 40, sy + Math.sin(ang) * 40);
    ctx.rotate(ang);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // minimapa
  const mm = Math.min(120, w * 0.28);
  const mx = w - mm - 12;
  const my = 84;
  const sc = mm / WORLD;
  ctx.fillStyle = "rgba(0,0,0,.55)";
  roundRect(ctx, mx - 4, my - 4, mm + 8, mm + 8, 8);
  ctx.fill();
  ctx.fillStyle = "#3b404c";
  for (const b of city.buildings) ctx.fillRect(mx + b.x * sc, my + b.y * sc, b.w * sc, b.h * sc);
  ctx.fillStyle = "#1d3b2a";
  for (const pk of city.parks) ctx.fillRect(mx + pk.x * sc, my + pk.y * sc, pk.w * sc, pk.h * sc);
  ctx.save();
  ctx.beginPath();
  ctx.rect(mx, my, mm, mm);
  ctx.clip();
  if (s.zone) {
    ctx.strokeStyle = "rgba(255,255,255,.8)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(mx + s.zone.cx * sc, my + s.zone.cy * sc, s.zone.r * sc, 0, Math.PI * 2);
    ctx.stroke();
  }
  // no multijogador, as posições do radar e os companheiros aparecem no minimapa
  for (const a of s.actors) {
    if (!a.name) continue;
    ctx.fillStyle = a.role === "cacador" ? HUNTER : HIDER;
    ctx.globalAlpha = a.ghost ? 0.6 : 1;
    ctx.beginPath();
    ctx.arc(mx + a.x * sc, my + a.y * sc, a.ghost ? 4 : 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (p.role !== "espectador") {
    ctx.fillStyle = p.role === "cacador" ? HUNTER : HIDER;
    ctx.beginPath();
    ctx.arc(mx + p.x * sc, my + p.y * sc, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // joystick virtual
  if (stick) {
    ctx.strokeStyle = "rgba(255,255,255,.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(stick.origin.x, stick.origin.y, 50, 0, Math.PI * 2);
    ctx.stroke();
    const dx = stick.cur.x - stick.origin.x;
    const dy = stick.cur.y - stick.origin.y;
    const l = Math.min(50, Math.hypot(dx, dy));
    const a = Math.atan2(dy, dx);
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.beginPath();
    ctx.arc(stick.origin.x + Math.cos(a) * l, stick.origin.y + Math.sin(a) * l, 20, 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
