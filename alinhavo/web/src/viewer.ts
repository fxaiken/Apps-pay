import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { paintBump, paintSide, whenReady } from "./compose";
import { loadGarment, type Built, type Side } from "./geometry";
import { fabricById, garmentById } from "./garments";
import type { Design } from "./types";

const canvas2d = (s: number) => { const c = document.createElement("canvas"); c.width = c.height = s; return c.getContext("2d", { alpha: false })!; };

/** Junta a cor e a estampa da app à textura do modelo: só o tecido muda de cor. */
function dress(m: THREE.MeshStandardMaterial, b: Built) {
  const over = b.mixed && !!m.bumpMap;
  m.normalMap = b.relief; m.side = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    s.uniforms.detailMap = { value: b.detail };
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D detailMap;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec3 det = texture2D( detailMap, vNormalMapUv ).rgb;
        float cloth = texture2D( normalMap, vNormalMapUv ).b;
        ${over ? "float ink = clamp( texture2D( bumpMap, vBumpMapUv ).b * 1.33 - 0.33, 0.0, 1.0 );" : "const float ink = 0.0;"}
        diffuseColor.rgb = mix( det, diffuseColor.rgb * mix( min( 1.0, det.g / 0.7 ), det.g / 0.7, cloth ), max( cloth, ink ) );`)
      // o canal azul do relevo guarda a máscara do tecido; z calcula-se de x e y
      .replace("#include <normal_fragment_maps>", THREE.ShaderChunk.normal_fragment_maps.replace("mapN.xy *= normalScale;", "mapN.xy *= normalScale; mapN.z = sqrt( max( 0.0, 1.0 - dot( mapN.xy, mapN.xy ) ) );") + `
        #ifdef USE_BUMPMAP
          normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
        #endif`);
  };
  m.customProgramCacheKey = () => `peca-${over}`;
  return m;
}

/** Uma peça vestida com o seu desenho. */
export class GarmentObject {
  group = new THREE.Group();
  meshes: Record<Side, THREE.Mesh>;
  private tex: Record<Side, { c: CanvasRenderingContext2D; t: THREE.CanvasTexture; b: CanvasRenderingContext2D; bt: THREE.CanvasTexture; m: THREE.MeshStandardMaterial }>;
  private base: THREE.MeshStandardMaterial;
  /** Distância a que a peça enche o enquadramento. */
  fit: { w: number; h: number; d: number };
  private lookKey: Record<Side, string> = { front: "", back: "" };
  private bumpKey: Record<Side, string> = { front: "", back: "" };

  constructor(public garment: string, public built: Built, size = 2048, aniso = 8) {
    const mk = () => {
      const c = canvas2d(size), t = new THREE.CanvasTexture(c.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
      const b = canvas2d(1024), bt = new THREE.CanvasTexture(b.canvas); bt.anisotropy = 4;
      return { c, t, b, bt, m: dress(new THREE.MeshStandardMaterial({ map: t, bumpMap: bt, bumpScale: 1.6, normalScale: new THREE.Vector2(1.25, 1.25) }), built) };
    };
    this.tex = { front: mk(), back: mk() }; this.base = dress(new THREE.MeshStandardMaterial(), built);
    const mesh = (g: THREE.BufferGeometry, mat: THREE.Material, name = "") => { const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; this.group.add(m); return m; };
    this.meshes = { front: mesh(built.front, this.tex.front.m, "front"), back: mesh(built.back, this.tex.back.m, "back") };
    if (built.base) mesh(built.base, this.base);
    const box = new THREE.Box3().setFromObject(this.group), size3 = box.getSize(new THREE.Vector3());
    this.fit = { w: size3.x, h: size3.y, d: size3.z / 2 };
    this.group.position.set(0, -(box.min.y + box.max.y) / 2, -(box.min.z + box.max.z) / 2);
  }

  paint(d: Design, overlay?: { side: Side; key: string; draw: (c: CanvasRenderingContext2D) => void }) {
    const fab = fabricById(d.fabric);
    for (const s of ["front", "back"] as const) {
      const x = this.tex[s];
      const o = overlay?.side === s ? overlay : undefined, look = JSON.stringify([d.color, d.fabric, o?.key, d.layers.filter((l) => l.side === s)]);
      if (look !== this.lookKey[s]) { this.lookKey[s] = paintSide(x.c, d, s, o?.draw) ? look : ""; x.t.needsUpdate = true; }
      x.m.roughness = fab.rough;
      const key = JSON.stringify([d.fabric, d.layers.filter((l) => l.side === s && !l.hidden && (this.built.mixed || l.effect === "embroidery" || l.effect === "puff"))]);
      if (key !== this.bumpKey[s]) { paintBump(x.b, d, s); x.bt.needsUpdate = true; this.bumpKey[s] = key; }
    }
    this.base.color.set(d.color); this.base.roughness = fab.rough;
  }
  /** A malha e as texturas do modelo ficam em memória para a próxima vez. */
  dispose() { for (const s of ["front", "back"] as const) { const x = this.tex[s]; x.t.dispose(); x.bt.dispose(); x.m.dispose(); x.c.canvas.width = x.b.canvas.width = 1; } this.base.dispose(); }
}

let env: THREE.Texture | null = null;
let envFor: THREE.WebGLRenderer | null = null;

export function setupScene(r: THREE.WebGLRenderer) {
  r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  let e = envFor === r ? env : null;
  if (!e) { const p = new THREE.PMREMGenerator(r); e = p.fromScene(new RoomEnvironment(), 0.06).texture; p.dispose(); if (!env) { env = e; envFor = r; } }
  scene.environment = e; scene.environmentIntensity = 0.36;
  const key = new THREE.DirectionalLight("#ffffff", 1.2); key.position.set(-3.2, 4.4, 4.2); key.castShadow = true;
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
  const [built] = await Promise.all([loadGarment(garmentById(d.garment).id), whenReady(d.layers)]);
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
