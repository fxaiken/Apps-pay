import * as THREE from "three";
import type { Clip, Garment } from "./garments";

export type Side = "front" | "back";
export type Point = { x: number; y: number };

const UNIT = 250; // 1000 unidades de desenho = 4 unidades de cena
const P = 126; // grelha do volume
const STEP = 1000 / 168; // malha

const scratch = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;

/** Resolve ∇²u = -1 dentro do contorno: enche a peça como um balão, sem arestas. */
function inflate(paths: string[]): Float32Array {
  scratch.canvas.width = scratch.canvas.height = P;
  scratch.clearRect(0, 0, P, P);
  scratch.save();
  // margem de 15% para que os prolongamentos caibam
  scratch.scale(P / 1300, P / 1300);
  scratch.translate(150, 150);
  // um pouco mais largo que a peça: a altura na borda vem da distância exata, não desta grelha
  scratch.lineWidth = 34; scratch.lineJoin = "round";
  for (const d of paths) { const p = new Path2D(d); scratch.fill(p); scratch.stroke(p); }
  scratch.restore();
  const px = scratch.getImageData(0, 0, P, P).data;
  const inside = new Uint8Array(P * P);
  for (let i = 0; i < P * P; i++) inside[i] = px[i * 4 + 3] > 127 ? 1 : 0;
  const u = new Float32Array(P * P);
  for (let it = 0; it < 420; it++) {
    for (let y = 1; y < P - 1; y++)
      for (let x = 1; x < P - 1; x++) {
        const i = y * P + x;
        if (!inside[i]) continue;
        const next = (u[i - 1] + u[i + 1] + u[i - P] + u[i + P] + 1) / 4;
        u[i] += 1.92 * (next - u[i]);
        if (u[i] < 0) u[i] = 0;
      }
  }
  let max = 0;
  for (const v of u) if (v > max) max = v;
  // expoente baixo: laterais cheias e frente quase plana, como tecido vestido
  for (let i = 0; i < u.length; i++) u[i] = Math.pow(u[i] / (max || 1), 0.42);
  return u;
}

function sampler(u: Float32Array) {
  return (x: number, y: number) => {
    const gx = Math.min(P - 1.001, Math.max(0, ((x + 150) / 1300) * P - 0.5));
    const gy = Math.min(P - 1.001, Math.max(0, ((y + 150) / 1300) * P - 0.5));
    const i = Math.floor(gx), j = Math.floor(gy), a = gx - i, b = gy - j, k = j * P + i;
    return (u[k] * (1 - a) + u[k + 1] * a) * (1 - b) + (u[k + P] * (1 - a) + u[k + P + 1] * a) * b;
  };
}

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y);
  const s = (v: number) => v * v * (3 - 2 * v);
  const a = s(x - i), b = s(y - j);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b - 0.5;
}

/** Pregas do tecido: verticais na bainha, diagonais a partir das axilas. */
function fold(x: number, y: number, seed: number) {
  const low = Math.min(1, Math.max(0, (y - 380) / 420));
  const c = x - 500;
  const drape = noise(x / 62 + seed + noise(y / 170, seed) * 1.5, y / 420) * (0.35 + low);
  const diag = noise((Math.abs(c) * 0.8 + y * 0.75) / 58 + seed * 2, (Math.abs(c) - y) / 260) * Math.exp(-(((Math.abs(c) - 190) / 90) ** 2) - ((y - 400) / 150) ** 2) * 1.5;
  const arm = Math.abs(c) > 230 ? noise((y + Math.abs(c) * 0.5) / 36, seed + Math.abs(c) / 200) * 0.8 : 0;
  return drape + diag + arm;
}

type Segment = [number, number, number, number];

function clipTools(clip: Clip) {
  const add = clip.add.map((d) => new Path2D(d));
  const cut = (clip.cut ?? []).map((d) => new Path2D(d));
  scratch.setTransform(1, 0, 0, 1, 0, 0);
  const inside = (x: number, y: number) => add.some((p) => scratch.isPointInPath(p, x, y)) && !cut.some((p) => scratch.isPointInPath(p, x, y));
  const segs: Segment[] = [];
  for (const d of [...clip.add, ...(clip.cut ?? [])]) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
    el.setAttribute("d", d);
    const n = Math.ceil(el.getTotalLength() / 5);
    let a = el.getPointAtLength(0);
    for (let i = 1; i <= n; i++) {
      const b = el.getPointAtLength((el.getTotalLength() * i) / n);
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      // só interessa a linha que separa dentro de fora (não as internas da união)
      if (inside(mx - (dy / l) * 1.2, my + (dx / l) * 1.2) !== inside(mx + (dy / l) * 1.2, my - (dx / l) * 1.2)) segs.push([a.x, a.y, b.x, b.y]);
      a = b;
    }
  }
  const nearest = (x: number, y: number): Point & { d: number } => {
    let best = Infinity, bx = x, by = y;
    for (const [ax, ay, cx, cy] of segs) {
      if (Math.abs(ax - x) > 60 || Math.abs(ay - y) > 60) continue;
      const dx = cx - ax, dy = cy - ay, k = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      const qx = ax + dx * k, qy = ay + dy * k, d = (qx - x) ** 2 + (qy - y) ** 2;
      if (d < best) { best = d; bx = qx; by = qy; }
    }
    return { x: bx, y: by, d: Math.sqrt(best) };
  };
  return { inside, nearest };
}

function panel(clip: Clip, side: Side, height: (x: number, y: number) => number): THREE.BufferGeometry {
  const { inside, nearest } = clipTools(clip);
  const N = Math.ceil(1000 / STEP) + 1;
  const ins = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) ins[j * N + i] = inside(i * STEP, j * STEP) ? 1 : 0;
  const map = new Int32Array(N * N).fill(-1);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const vert = (i: number, j: number) => {
    const k = j * N + i;
    if (map[k] >= 0) return map[k];
    const p = ins[k] ? { x: i * STEP, y: j * STEP } : nearest(i * STEP, j * STEP);
    const wx = side === "front" ? p.x : 1000 - p.x;
    const h = height(wx, p.y);
    pos.push((wx - 500) / UNIT, (500 - p.y) / UNIT, (side === "front" ? h : -h) / UNIT);
    uv.push(p.x / 1000, 1 - p.y / 1000);
    return (map[k] = pos.length / 3 - 1);
  };
  const tri = (a: number[], b: number[], c: number[]) => {
    if (!(ins[a[1] * N + a[0]] || ins[b[1] * N + b[0]] || ins[c[1] * N + c[0]])) return;
    const v = [vert(a[0], a[1]), vert(b[0], b[1]), vert(c[0], c[1])];
    idx.push(v[0], v[1], v[2]);
  };
  for (let j = 0; j < N - 1; j++)
    for (let i = 0; i < N - 1; i++) {
      const A = [i, j], B = [i + 1, j], C = [i + 1, j + 1], D = [i, j + 1];
      if ((i + j) % 2) { tri(A, D, B); tri(B, D, C); } else { tri(A, D, C); tri(A, C, B); }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export type Built = { front: THREE.BufferGeometry; back: THREE.BufferGeometry; extras: { geo: THREE.BufferGeometry; tone: "base" | "trim" | "metal" }[] };

const cache = new Map<string, Built>();

export function buildGarment(g: Garment): Built {
  const hit = cache.get(g.id);
  if (hit) return hit;
  const vol = sampler(inflate(g.body)), outline = clipTools({ add: g.body });
  const s = (x: number, y: number) => {
    if (!outline.inside(x, y)) return 0;
    const e = Math.min(1, outline.nearest(x, y).d / 52);
    return vol(x, y) * Math.sqrt(e * (2 - e));
  };
  const H = (seed: number, k: number) => (x: number, y: number) => {
    const h = s(x, y);
    return h * g.thick * k + fold(x, y, seed) * 15 * g.folds * Math.min(1, h * 1.6);
  };
  const hf = H(3.1, 1), hb = H(8.7, 0.85);
  const front = panel(g.front, "front", hf), back = panel(g.back, "back", hb);
  const at = (x: number, y: number, lift = 3) => new THREE.Vector3((x - 500) / UNIT, (500 - y) / UNIT, (hf(x, y) + lift) / UNIT);
  const extras: Built["extras"] = [];
  const tube = (pts: THREE.Vector3[], r: number, tone: "base" | "trim" | "metal") => extras.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r / UNIT, 10), tone });
  for (const e of g.extras) {
    if (e === "drawstring") for (const d of [-1, 1]) {
      const pts = [0, 1, 2, 3, 4, 5].map((i) => at(500 + d * (26 + i * 4 + (i % 2) * 2), 226 + i * 23, 5));
      tube(pts, 4.2, "trim");
      tube([at(500 + d * 47, 342, 5), at(500 + d * 48, 358, 5)], 5.4, "metal");
    }
    if (e === "waistcord") for (const d of [-1, 1]) tube([at(500 + d * 6, 128, 2), at(500 + d * 16, 160, 8), at(500 + d * 24, 215, 6), at(500 + d * 20, 262, 5)], 4, "trim");
    if (e === "zipper") {
      const y = g.id === "sweat-quarter" ? 200 : g.id === "bomber" ? 210 : 262;
      tube([at(500, y, 4), at(500, y + 16, 8)], 8, "metal");
      tube([at(500, y + 16, 8), at(501, y + 46, 7)], 4, "metal");
    }
    if (e === "buttons") {
      const ys = g.id === "polo" ? [250, 296, 342] : g.id === "varsity" ? [230, 325, 420, 515, 610, 705] : [330, 420, 510, 600, 690];
      for (const y of ys) {
        const c = new THREE.CylinderGeometry(8 / UNIT, 8 / UNIT, 4 / UNIT, 20);
        c.rotateX(Math.PI / 2);
        c.translate(...at(500, y, 2).toArray());
        extras.push({ geo: c, tone: g.id === "varsity" ? "metal" : "trim" });
      }
    }
    if (e === "straps") for (const z of [1, -1]) {
      const pts = [[370, 420], [368, 330], [385, 200], [440, 110], [500, 90], [560, 110], [615, 200], [632, 330], [630, 420]].map(([x, y]) => new THREE.Vector3((x - 500) / UNIT, (500 - y) / UNIT, (z * (y > 360 ? 40 : 26)) / UNIT));
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 13 / UNIT, 8);
      extras.push({ geo, tone: "base" });
    }
    if (e === "brim") {
      const geo = new THREE.PlaneGeometry(1, 1, 48, 20);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) * 2, v = 0.5 - p.getY(i);
        const ang = u * 1.32;
        const inner = new THREE.Vector2(Math.sin(ang) * 238, Math.cos(ang) * 205);
        const reach = 235 * Math.pow(Math.cos(u * 1.5), 0.55) * v;
        const y = 664 - Math.abs(u) ** 2 * 26 + reach * 0.28 + (u * u) * reach * 0.35;
        p.setXYZ(i, inner.x / UNIT, (500 - y) / UNIT, (inner.y + reach) / UNIT);
      }
      geo.computeVertexNormals();
      extras.push({ geo, tone: "base" });
    }
  }
  const built = { front, back, extras };
  cache.set(g.id, built);
  return built;
}
