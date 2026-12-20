// Treino a solo, offline: tu (com o GPS real) contra drones caçadores virtuais.
// Os drones voam em linha recta (por cima dos prédios), vão ao sítio onde o radar te viu
// e perseguem-te quando estás perto. Tudo corre no telemóvel, sem internet.

import { distance, gpsPingIndex, gpsZoneRadius, offset, type GpsSettings, type LatLng } from "@shared/protocol";

export interface SoloSettings {
  radius: number; // m
  duration: number; // min
  hideTime: number; // min
  pingEvery: number; // min
  drones: number;
  speed: number; // m/s
}

export const SOLO_OPTIONS = {
  radius: [150, 300, 500],
  duration: [10, 15, 20, 30],
  hideTime: [1, 2],
  pingEvery: [1, 2],
  drones: [1, 2, 3, 4],
  speed: [
    { v: 1.0, label: "A passear" },
    { v: 1.5, label: "A andar" },
    { v: 2.3, label: "A correr" },
  ],
};

export const DEFAULT_SOLO: SoloSettings = { radius: 300, duration: 15, hideTime: 1, pingEvery: 1, drones: 2, speed: 1.0 };

export const SOLO = {
  vision: 30, // m — o drone vê-te a esta distância
  danger: 70, // m — aviso
  catchBase: 8, // m — somado a metade da imprecisão do GPS (até 15 m)
  chaseBoost: 1.15,
  chaseMs: 15_000, // a perseguição gasta a bateria do drone…
  rechargeMs: 20_000, // …que depois tem de recarregar (não te persegue)
  pingNoise: 40,
  live: 70, // m — vês o drone ao vivo a esta distância
  zoneMin: 0.5, // a zona encolhe até metade (com drones, uma zona minúscula seria impossível)
};

export interface Drone extends LatLng {
  id: number;
  mode: "espera" | "patrulha" | "investiga" | "persegue" | "recarrega";
  target: LatLng | null;
  chaseUntil: number;
  rechargeUntil: number;
  /** Última posição em que o jogador viu este drone. */
  seen: LatLng & { at: number };
}

export interface SoloState {
  settings: SoloSettings;
  center: LatLng;
  startAt: number;
  last: number;
  drones: Drone[];
  ping: number;
  disguiseLeft: boolean;
  disguisePing: number;
  status: "jogo" | "venceu" | "apanhado";
  endedAt: number;
  outside: boolean;
}

export type SoloEvent =
  | { type: "radar"; hidden: boolean }
  | { type: "perigo"; dist: number }
  | { type: "visto" }
  | { type: "fora" }
  | { type: "apanhado" }
  | { type: "venceu" };

export const soloZoneRadius = (s: SoloState, elapsedSec: number) => gpsZoneRadius(elapsedSec, asGps(s.settings), SOLO.zoneMin);

export const asGps = (s: SoloSettings): GpsSettings => ({
  radius: s.radius,
  duration: s.duration,
  hideTime: s.hideTime,
  pingEvery: s.pingEvery,
  hunters: s.drones,
});

export function createSolo(settings: SoloSettings, center: LatLng, now = Date.now()): SoloState {
  const drones: Drone[] = Array.from({ length: settings.drones }, (_, i) => {
    // começam juntos ao centro, ligeiramente afastados
    const p = offset(center, 5, (i / settings.drones) * Math.PI * 2);
    return { id: i + 1, ...p, mode: "espera", target: null, chaseUntil: 0, rechargeUntil: 0, seen: { ...p, at: now } };
  });
  return {
    settings,
    center,
    startAt: now,
    last: now,
    drones,
    ping: 0,
    disguiseLeft: true,
    disguisePing: 0,
    status: "jogo",
    endedAt: 0,
    outside: false,
  };
}

function bearing(a: LatLng, b: LatLng) {
  const r = Math.PI / 180;
  const y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
  return Math.atan2(y, x);
}

function moveToward(d: Drone, target: LatLng, meters: number) {
  const dist = distance(d, target);
  if (dist <= meters) {
    d.lat = target.lat;
    d.lng = target.lng;
    return true;
  }
  const p = offset(d, meters, bearing(d, target));
  d.lat = p.lat;
  d.lng = p.lng;
  return false;
}

function randomInZone(center: LatLng, r: number): LatLng {
  return offset(center, Math.sqrt(Math.random()) * r * 0.9, Math.random() * Math.PI * 2);
}

/** Disfarce: o próximo radar não te mostra e os drones que te perseguem perdem-te de vista. */
export function applySoloDisguise(s: SoloState, now = Date.now()) {
  if (!s.disguiseLeft || s.status !== "jogo") return false;
  s.disguiseLeft = false;
  s.disguisePing = s.ping + 1;
  for (const d of s.drones) {
    if (d.mode === "persegue") {
      d.mode = "recarrega";
      d.rechargeUntil = now + SOLO.rechargeMs;
      d.target = null;
    }
  }
  return true;
}

/** Avança o jogo até `now`. `me` é a última posição GPS (com precisão em metros). */
export function soloStep(s: SoloState, now: number, me: (LatLng & { acc: number }) | null): SoloEvent[] {
  const events: SoloEvent[] = [];
  if (s.status !== "jogo") return events;
  const gs = asGps(s.settings);
  const elapsed = (now - s.startAt) / 1000;
  // passos pequenos para que um telemóvel suspenso não faça os drones "teletransportar"
  let dtTotal = Math.max(0, Math.min(600, (now - s.last) / 1000));
  s.last = now;

  if (elapsed >= s.settings.duration * 60) {
    s.status = "venceu";
    s.endedAt = now;
    events.push({ type: "venceu" });
    return events;
  }
  if (!me) return events;

  const hiding = elapsed < s.settings.hideTime * 60;
  const zoneR = soloZoneRadius(s, elapsed);
  const wasOutside = s.outside;
  s.outside = !hiding && distance(me, s.center) - Math.min(me.acc, 20) > zoneR;
  if (s.outside && !wasOutside) events.push({ type: "fora" });

  // radar
  const idx = gpsPingIndex(elapsed, gs);
  if (idx > s.ping) {
    s.ping = idx;
    const hidden = s.disguisePing === idx;
    events.push({ type: "radar", hidden });
    if (!hidden) {
      const noisy = offset(me, Math.random() * SOLO.pingNoise, Math.random() * Math.PI * 2);
      for (const d of s.drones) {
        if (d.mode !== "persegue") {
          d.mode = "investiga";
          d.target = noisy;
        }
      }
    }
  }
  if (hiding) return events;

  while (dtTotal > 0) {
    const dt = Math.min(1, dtTotal);
    dtTotal -= dt;
    const t = now - dtTotal * 1000;
    for (const d of s.drones) {
      if (d.mode === "recarrega" && t >= d.rechargeUntil) d.mode = "patrulha";
      if (d.mode === "persegue" && t >= d.chaseUntil) {
        // bateria da perseguição esgotada
        d.mode = "recarrega";
        d.rechargeUntil = t + SOLO.rechargeMs;
        d.target = randomInZone(s.center, zoneR);
      }
      const dist = distance(d, me);
      const sees = d.mode !== "recarrega" && (s.outside || dist < SOLO.vision + Math.min(me.acc, 20) / 2);
      if (sees) {
        if (d.mode !== "persegue") {
          events.push({ type: "visto" });
          d.chaseUntil = t + SOLO.chaseMs;
        }
        d.mode = "persegue";
        d.target = { lat: me.lat, lng: me.lng };
      } else if (d.mode === "persegue") {
        d.mode = "investiga"; // vai ao último sítio onde te viu
      }
      if (d.mode === "espera" || !d.target) {
        if (d.mode !== "recarrega") d.mode = "patrulha";
        d.target = randomInZone(s.center, zoneR);
      }
      const factor = d.mode === "persegue" ? SOLO.chaseBoost : d.mode === "investiga" ? 1 : d.mode === "recarrega" ? 0.5 : 0.7;
      const arrived = moveToward(d, d.target, s.settings.speed * factor * dt);
      if (arrived && d.mode !== "persegue") {
        if (d.mode !== "recarrega") d.mode = "patrulha";
        d.target = randomInZone(s.center, zoneR);
      }
      if (distance(d, me) <= SOLO.catchBase + Math.min(me.acc, 15) / 2) {
        s.status = "apanhado";
        s.endedAt = now;
        events.push({ type: "apanhado" });
        return events;
      }
    }
  }

  const nearest = Math.min(...s.drones.map((d) => distance(d, me)));
  if (nearest < SOLO.danger) events.push({ type: "perigo", dist: Math.ceil(nearest / 5) * 5 });
  for (const d of s.drones) {
    if (distance(d, me) < SOLO.live) d.seen = { lat: d.lat, lng: d.lng, at: now };
  }
  return events;
}

/** Pontos: 10 por minuto sobrevivido depois da espera, +200 se aguentares até ao fim. */
export function soloScore(s: SoloState) {
  const seek = Math.max(0, ((s.endedAt || Date.now()) - s.startAt) / 60_000 - s.settings.hideTime);
  return Math.floor(seek) * 10 + (s.status === "venceu" ? 200 : 0) + Math.round(s.settings.speed * 10) * s.settings.drones;
}
