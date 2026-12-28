import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { paintBump, paintSide, whenReady } from "./compose";
import { loadGarment, type Built, type Side } from "./geometry";
import { fabricById, garmentById } from "./garments";
import type { Design } from "./types";

const canvas2d = (s: number) => { const c = document.createElement("canvas"); c.width = c.height = s; return c.getContext("2d", { alpha: false })!; };

let ribTex: THREE.CanvasTexture | null = null;
/** Canelado das golas e punhos: riscas ao longo da tira. */
function ribs() {
  if (ribTex) return ribTex;
  const c = canvas2d(256), g = c.createLinearGradient(0, 0, 32, 0);
  for (let i = 0; i <= 8; i++) { const v = Math.round(255 * (0.5 - 0.5 * Math.cos((i / 8) * 2 * Math.PI))); g.addColorStop(i / 8, `rgb(${v},${v},${v})`); }
  c.fillStyle = g;
  for (let x = 0; x < 256; x += 32) { c.setTransform(1, 0, 0, 1, x, 0); c.fillRect(0, 0, 32, 256); }
  ribTex = new THREE.CanvasTexture(c.canvas); ribTex.wrapS = ribTex.wrapT = THREE.RepeatWrapping; ribTex.repeat.set(4, 1);
  return ribTex;
}

/** Uma peça vestida com o seu desenho. */
export class GarmentObject {
  group = new THREE.Group();
  meshes: Record<Side, THREE.Mesh>;
  private tex: Record<Side, { c: CanvasRenderingContext2D; t: THREE.CanvasTexture; b: CanvasRenderingContext2D; bt: THREE.CanvasTexture; m: THREE.MeshStandardMaterial }>;
  private inner = new THREE.MeshStandardMaterial({ side: THREE.BackSide, roughness: 1 });
  private base = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, vertexColors: true });
  private rib = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, vertexColors: true, bumpMap: ribs(), bumpScale: 5 });
  private trim = new THREE.MeshStandardMaterial({ roughness: 0.9, vertexColors: true });
  private metal = new THREE.MeshStandardMaterial({ color: "#c4c7cc", metalness: 0.95, roughness: 0.28 });
  /** Distância a que a peça enche o enquadramento. */
  fit: { w: number; h: number; d: number };
  private lookKey: Record<Side, string> = { front: "", back: "" };
  private bumpKey: Record<Side, string> = { front: "", back: "" };

  constructor(public garment: string, public built: Built, size = 2048, aniso = 8) {
    const mk = () => {
      const c = canvas2d(size), t = new THREE.CanvasTexture(c.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
      const b = canvas2d(1024), bt = new THREE.CanvasTexture(b.canvas); bt.anisotropy = 4;
      return { c, t, b, bt, m: new THREE.MeshStandardMaterial({ map: t, bumpMap: bt, bumpScale: 1.6, roughness: 0.92, vertexColors: true }) };
    };
    this.tex = { front: mk(), back: mk() };
    const mesh = (s: Side) => {
      const m = new THREE.Mesh(this.built[s], this.tex[s].m); m.name = s; m.castShadow = m.receiveShadow = true;
      // o verso vê-se por dentro do decote; o enrolamento dos triângulos é trocado no lado de trás
      const i = new THREE.Mesh(this.built[s], this.inner); i.receiveShadow = true;
      this.group.add(m, i); return m;
    };
    this.meshes = { front: mesh("front"), back: mesh("back") };
    for (const e of this.built.extras) { const m = new THREE.Mesh(e.geo, this[e.tone]); m.castShadow = m.receiveShadow = true; this.group.add(m); }
    const box = new THREE.Box3().setFromObject(this.group), size3 = box.getSize(new THREE.Vector3());
    this.fit = { w: size3.x, h: size3.y, d: size3.z / 2 };
    this.group.position.z = -(box.min.z + box.max.z) / 2;
    this.group.position.y = -(box.min.y + box.max.y) / 2;
  }

  paint(d: Design, overlay?: { side: Side; key: string; draw: (c: CanvasRenderingContext2D) => void }) {
    const g = garmentById(this.garment), fab = fabricById(d.fabric);
    for (const s of ["front", "back"] as const) {
      const x = this.tex[s];
      const o = overlay?.side === s ? overlay : undefined, look = JSON.stringify([d.color, d.fabric, o?.key, d.layers.filter((l) => l.side === s)]);
      if (look !== this.lookKey[s]) { this.lookKey[s] = paintSide(x.c, g, d, s, o?.draw) ? look : ""; x.t.needsUpdate = true; }
      x.m.roughness = fab.rough;
      const key = JSON.stringify([d.fabric, d.layers.filter((l) => l.side === s && !l.hidden && (l.effect === "embroidery" || l.effect === "puff"))]);
      if (key !== this.bumpKey[s]) { paintBump(x.b, g, d, s); x.bt.needsUpdate = true; this.bumpKey[s] = key; }
    }
    this.base.color.set(d.color); this.base.roughness = fab.rough;
    this.rib.color.set(d.color);
    this.inner.color.set(d.color).multiplyScalar(0.3);
    this.trim.color.set(d.color).lerp(new THREE.Color("#ffffff"), 0.14);
  }
  dispose() { for (const s of ["front", "back"] as const) { const x = this.tex[s]; x.t.dispose(); x.bt.dispose(); x.m.dispose(); x.c.canvas.width = x.b.canvas.width = 1; } this.inner.dispose(); this.base.dispose(); this.rib.dispose(); this.trim.dispose(); this.metal.dispose(); }
}

let env: THREE.Texture | null = null;
let envFor: THREE.WebGLRenderer | null = null;

export function setupScene(r: THREE.WebGLRenderer) {
  r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  let e = envFor === r ? env : null;
  if (!e) { const p = new THREE.PMREMGenerator(r); e = p.fromScene(new RoomEnvironment(), 0.06).texture; p.dispose(); if (!env) { env = e; envFor = r; } }
  scene.environment = e; scene.environmentIntensity = 0.37;
  const key = new THREE.DirectionalLight("#ffffff", 1.32); key.position.set(-3.2, 4.4, 4.2); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0012; key.shadow.normalBias = 0.03; key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  const rim = new THREE.DirectionalLight("#dfe8ff", 1.1); rim.position.set(3.5, 1.5, -3);
  const back = new THREE.DirectionalLight("#ffffff", 0.9); back.position.set(-2, 2.5, -4.5);
  // acompanha a câmara: a peça nunca fica às escuras de costas
  const lights = new THREE.Group(); lights.add(key, key.target, rim, back);
  scene.add(lights);
  return { scene, lights };
}

let shared: { r: THREE.WebGLRenderer; scene: THREE.Scene; lights: THREE.Group; cam: THREE.PerspectiveCamera } | null = null;
function offscreen() {
  if (shared) return shared;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  return (shared = { r, ...setupScene(r), cam });
}

export type Shot = { w: number; h: number; yaw?: number; pitch?: number; zoom?: number; roll?: number };

/** Prepara um desenho para vários fotogramas (fotos ou vídeo). O resultado tem fundo transparente. */
export async function stage(d: Design) {
  const [built] = await Promise.all([loadGarment(d.garment), whenReady(d.layers)]);
  const s = offscreen(), obj = new GarmentObject(d.garment, built);
  obj.paint(d);
  const pivot = new THREE.Group(); pivot.add(obj.group); s.scene.add(pivot);
  return {
    frame({ w, h, yaw = 0, pitch = 0, zoom = 1, roll = 0 }: Shot): HTMLCanvasElement {
      if (s.r.domElement.width !== w || s.r.domElement.height !== h) s.r.setSize(w, h, false);
      s.cam.aspect = w / h;
      const dist = (Math.max(obj.fit.h, obj.fit.w / (w / h)) * 1.16) / (2 * Math.tan((s.cam.fov * Math.PI) / 360)) / zoom + obj.fit.d;
      pivot.rotation.set(pitch, yaw, roll); s.cam.position.set(0, 0, dist); s.cam.updateProjectionMatrix();
      s.r.render(s.scene, s.cam);
      return s.r.domElement;
    },
    dispose() { s.scene.remove(pivot); obj.dispose(); },
  };
}

export async function snapshot(d: Design, shot: Shot, type = "image/webp"): Promise<Blob> {
  const st = await stage(d);
  try { const c = st.frame(shot); return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("render"))), type, 0.9)); }
  finally { st.dispose(); }
}
