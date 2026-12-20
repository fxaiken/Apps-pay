// Motor do jogo "Sumiço": mapa de cidade, fugitivo, caçadores com IA, radar e zona.

export type Difficulty = "facil" | "normal" | "dificil";

export interface Vec {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Hunter extends Vec {
  mode: "patrulha" | "investiga" | "persegue";
  path: Vec[];
  lastSeen: Vec | null;
  speed: number;
}

export interface Item extends Vec {
  kind: "moeda" | "disfarce";
  taken: boolean;
}

export interface City {
  buildings: Rect[];
  parks: Rect[];
  bushes: (Vec & { r: number })[];
}

export interface GameState extends City {
  t: number;
  duration: number;
  player: Vec & { energy: number; disguise: number; charges: number; hidden: boolean };
  hunters: Hunter[];
  buildings: Rect[];
  parks: Rect[];
  bushes: (Vec & { r: number })[];
  items: Item[];
  score: number;
  zone: { cx: number; cy: number; r: number; r0: number; r1: number };
  nextPing: number;
  pingEvery: number;
  pingFx: { x: number; y: number; age: number } | null;
  visionRange: number;
  status: "jogando" | "venceu" | "apanhado" | "sem-energia";
}

export const WORLD = 1400;
export const CELL = 200;
const STREET = 60;
const NODES = WORLD / CELL + 1; // cruzamentos por linha
const PLAYER_R = 11;
const HUNTER_R = 12;
export const PLAYER_SPEED = 150;
export const ZONE_MIN = 240;
export const HEAD_START = 8;

const SETTINGS: Record<Difficulty, { hunters: number; hSpeed: number; ping: number; vision: number }> = {
  facil: { hunters: 2, hSpeed: 105, ping: 30, vision: 140 },
  normal: { hunters: 3, hSpeed: 128, ping: 22, vision: 180 },
  dificil: { hunters: 4, hSpeed: 140, ping: 15, vision: 210 },
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function circleHitsRect(c: Vec, r: number, b: Rect) {
  const nx = Math.max(b.x, Math.min(c.x, b.x + b.w));
  const ny = Math.max(b.y, Math.min(c.y, b.y + b.h));
  return (c.x - nx) ** 2 + (c.y - ny) ** 2 < r * r;
}

const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

/** Cidade determinística a partir da semente: igual no servidor e em todos os jogadores. */
export function createCity(seed: number): City & { items: Item[]; zoneCenter: Vec } {
  const rand = rng(seed);
  const buildings: Rect[] = [];
  const parks: Rect[] = [];
  const bushes: (Vec & { r: number })[] = [];
  const blocks = WORLD / CELL;

  for (let i = 0; i < blocks; i++) {
    for (let j = 0; j < blocks; j++) {
      const bx = i * CELL + STREET / 2;
      const by = j * CELL + STREET / 2;
      const size = CELL - STREET;
      if (rand() < 0.22) {
        parks.push({ x: bx, y: by, w: size, h: size });
        const n = 3 + Math.floor(rand() * 3);
        for (let k = 0; k < n; k++) {
          bushes.push({ x: bx + 25 + rand() * (size - 50), y: by + 25 + rand() * (size - 50), r: 18 + rand() * 10 });
        }
      } else if (rand() < 0.35) {
        // quarteirão dividido em dois prédios com beco no meio
        const half = (size - 24) / 2;
        buildings.push({ x: bx, y: by, w: half, h: size });
        buildings.push({ x: bx + half + 24, y: by, w: half, h: size });
      } else {
        buildings.push({ x: bx, y: by, w: size, h: size });
      }
    }
  }

  const items: Item[] = [];
  const onStreet = (): Vec => {
    const horizontal = rand() < 0.5;
    const line = Math.floor(rand() * (NODES - 2) + 1) * CELL;
    const along = 40 + rand() * (WORLD - 80);
    return horizontal ? { x: along, y: line } : { x: line, y: along };
  };
  for (let k = 0; k < 18; k++) items.push({ ...onStreet(), kind: "moeda", taken: false });
  for (let k = 0; k < 4; k++) items.push({ ...onStreet(), kind: "disfarce", taken: false });
  const zoneCenter = { x: CELL * (2 + Math.floor(rand() * 3)), y: CELL * (2 + Math.floor(rand() * 3)) };
  return { buildings, parks, bushes, items, zoneCenter };
}

export function createGame(difficulty: Difficulty, seed = Date.now()): GameState {
  const cfg = SETTINGS[difficulty];
  const { buildings, parks, bushes, items, zoneCenter } = createCity(seed);
  const player = { x: CELL * 3, y: CELL * 3, energy: 100, disguise: 0, charges: 1, hidden: false };
  const corners: Vec[] = [
    { x: CELL, y: CELL },
    { x: WORLD - CELL, y: WORLD - CELL },
    { x: WORLD - CELL, y: CELL },
    { x: CELL, y: WORLD - CELL },
  ];
  const hunters: Hunter[] = corners.slice(0, cfg.hunters).map((c) => ({
    ...c,
    mode: "patrulha",
    path: [],
    lastSeen: null,
    speed: cfg.hSpeed,
  }));

  return {
    t: 0,
    duration: 180,
    player,
    hunters,
    buildings,
    parks,
    bushes,
    items,
    score: 0,
    zone: { cx: zoneCenter.x, cy: zoneCenter.y, r: WORLD, r0: WORLD, r1: ZONE_MIN },
    nextPing: cfg.ping,
    pingEvery: cfg.ping,
    pingFx: null,
    visionRange: cfg.vision,
    status: "jogando",
  };
}

export function blocked(g: City, p: Vec, r: number) {
  if (p.x < r || p.y < r || p.x > WORLD - r || p.y > WORLD - r) return true;
  return g.buildings.some((b) => circleHitsRect(p, r, b));
}

function moveWithSlide(g: City, e: Vec, dx: number, dy: number, r: number) {
  const nx = { x: e.x + dx, y: e.y };
  if (!blocked(g, nx, r)) e.x = nx.x;
  const ny = { x: e.x, y: e.y + dy };
  if (!blocked(g, ny, r)) e.y = ny.y;
}

export function lineOfSight(g: City, a: Vec, b: Vec) {
  const d = dist(a, b);
  const steps = Math.ceil(d / 8);
  for (let i = 1; i < steps; i++) {
    const p = { x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps };
    if (g.buildings.some((r) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h)) return false;
  }
  return true;
}

// Só as ruas interiores (as da borda têm meia largura e não cabem os caçadores).
const nearestNode = (p: Vec): Vec => ({
  x: Math.min(NODES - 2, Math.max(1, Math.round(p.x / CELL))) * CELL,
  y: Math.min(NODES - 2, Math.max(1, Math.round(p.y / CELL))) * CELL,
});

// Ruas formam uma grelha completa: caminho em "L" pelos cruzamentos.
// Para sair da posição actual segue o eixo da rua onde está (becos são verticais).
function streetPath(g: GameState, from: Vec, to: Vec): Vec[] {
  const a = nearestNode(from);
  const b = nearestNode(to);
  const onHorizontal = Math.abs(from.y - a.y) < STREET / 2;
  const exit = onHorizontal ? { x: a.x, y: from.y } : { x: from.x, y: a.y };
  const path = [exit, a, { x: b.x, y: a.y }, b];
  if (!blocked(g, to, HUNTER_R)) path.push(to);
  return path;
}

function randomNodeInZone(g: GameState): Vec {
  for (let k = 0; k < 20; k++) {
    const n = { x: (1 + Math.floor(Math.random() * (NODES - 2))) * CELL, y: (1 + Math.floor(Math.random() * (NODES - 2))) * CELL };
    if (Math.hypot(n.x - g.zone.cx, n.y - g.zone.cy) < g.zone.r) return n;
  }
  return { x: g.zone.cx, y: g.zone.cy };
}

/** Move uma personagem conforme o comando (joystick/teclado), deslizando nas paredes. */
export function moveActor(city: City, e: Vec, input: Vec, speed: number, dt: number, r = PLAYER_R) {
  const len = Math.hypot(input.x, input.y);
  if (len <= 0.05) return;
  const k = Math.min(1, len) / len;
  moveWithSlide(city, e, input.x * k * speed * dt, input.y * k * speed * dt, r);
}

export const inBush = (city: City, p: Vec) => city.bushes.some((b) => dist(b, p) < b.r);

/** Regra de visão partilhada: alcance, paredes, arbustos e disfarce. */
export function canSee(city: City, from: Vec, to: Vec, range: number, hidden: boolean, disguised: boolean) {
  const d = dist(from, to);
  if (disguised || d > range || (hidden && d >= 45)) return false;
  return lineOfSight(city, from, to);
}

/** A zona encolhe linearmente até 85% da duração. */
export const zoneRadius = (t: number, duration: number) =>
  WORLD + (ZONE_MIN - WORLD) * Math.min(1, Math.max(0, t) / (duration * 0.85));

export function step(g: GameState, dt: number, input: Vec, useDisguise: boolean) {
  if (g.status !== "jogando") return;
  g.t += dt;
  const p = g.player;

  // jogador
  moveActor(g, p, input, PLAYER_SPEED, dt);
  if (useDisguise && p.charges > 0 && p.disguise <= 0) {
    p.charges--;
    p.disguise = 6;
  }
  p.disguise = Math.max(0, p.disguise - dt);
  p.hidden = inBush(g, p);

  // itens
  for (const it of g.items) {
    if (!it.taken && dist(it, p) < 18) {
      it.taken = true;
      if (it.kind === "moeda") g.score += 10;
      else p.charges++;
    }
  }

  // zona encolhe até 85% do tempo
  g.zone.r = zoneRadius(g.t, g.duration);
  const outside = Math.hypot(p.x - g.zone.cx, p.y - g.zone.cy) > g.zone.r;
  p.energy = Math.max(0, Math.min(100, p.energy + (outside ? -9 : 2) * dt));
  if (p.energy <= 0) g.status = "sem-energia";

  // radar: revela a posição aproximada do fugitivo
  g.nextPing -= dt;
  if (g.nextPing <= 0) {
    g.nextPing = g.pingEvery;
    if (p.disguise <= 0) {
      const noisy = { x: p.x + (Math.random() - 0.5) * 80, y: p.y + (Math.random() - 0.5) * 80 };
      g.pingFx = { ...noisy, age: 0 };
      for (const h of g.hunters) {
        if (h.mode !== "persegue") {
          h.mode = "investiga";
          h.path = streetPath(g, h, noisy);
        }
      }
    }
  }
  if (g.pingFx) {
    g.pingFx.age += dt;
    if (g.pingFx.age > 2.5) g.pingFx = null;
  }

  // contagem inicial: os caçadores esperam enquanto o fugitivo se esconde
  if (g.t < HEAD_START) return;

  // caçadores
  for (const h of g.hunters) {
    if (canSee(g, h, p, g.visionRange, p.hidden, p.disguise > 0)) {
      h.mode = "persegue";
      h.lastSeen = { x: p.x, y: p.y };
    } else if (h.mode === "persegue") {
      h.mode = "investiga";
      h.path = h.lastSeen ? streetPath(g, h, h.lastSeen) : [];
    }

    let target: Vec | null = null;
    let speed = h.speed;
    if (h.mode === "persegue") {
      target = p;
      speed *= 1.08;
    } else {
      while (h.path.length && dist(h, h.path[0]) < 8) h.path.shift();
      if (!h.path.length) {
        h.mode = "patrulha";
        h.path = streetPath(g, h, randomNodeInZone(g));
      }
      target = h.path[0];
    }
    if (target) {
      const dx = target.x - h.x;
      const dy = target.y - h.y;
      const l = Math.hypot(dx, dy) || 1;
      const sx = h.x;
      const sy = h.y;
      moveWithSlide(g, h, (dx / l) * speed * dt, (dy / l) * speed * dt, HUNTER_R);
      // preso numa esquina durante a perseguição: volta às ruas
      if (h.mode === "persegue" && Math.hypot(h.x - sx, h.y - sy) < speed * dt * 0.3) {
        h.mode = "investiga";
        h.path = streetPath(g, h, p);
      }
    }
    if (dist(h, p) < PLAYER_R + HUNTER_R - 2) g.status = "apanhado";
  }

  if (g.status === "jogando" && g.t >= g.duration) {
    g.status = "venceu";
    g.score += Math.round(p.energy) + 100;
  }
}

export const RADII = { PLAYER_R, HUNTER_R };
