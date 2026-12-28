import * as THREE from "three";

export type Side = "front" | "back";
export type Built = {
  front: THREE.BufferGeometry; back: THREE.BufferGeometry;
  /** Interior da gola, das mangas e tudo o que não se estampa. */
  base: THREE.BufferGeometry | null;
  detail: THREE.Texture; relief: THREE.Texture;
  /** Unidades de estampa por unidade do modelo, e altura (0–1000) do centro. */
  scale: number; mid: number;
  /** Tem zonas grandes que não mudam de cor, e que também se estampam. */
  mixed: boolean;
};

const cache = new Map<string, Promise<Built>>();
type Head = { s: number; y: number; mixed: boolean; parts: [Side | "base", number, number][] };

/** Lê uma peça preparada por `models/convert.py`. */
function parse(buf: ArrayBuffer, detail: THREE.Texture, relief: THREE.Texture): Built {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head;
  let o = 4 + n;
  const skip = (bytes: number) => { const at = o; o += bytes + (-bytes & 3); return at; };
  const out: Partial<Record<Side | "base", THREE.BufferGeometry>> = {};
  for (const [name, nv, ni] of head.parts) {
    const g = new THREE.BufferGeometry();
    const pos = Float32Array.from(new Int16Array(buf, skip(nv * 6), nv * 3), (v) => v / 20000);
    // três valores de 16 bits por vértice não ficam alinhados a 4 bytes: a GPU recebe floats
    const nor = Float32Array.from(new Int16Array(buf, skip(nv * 6), nv * 3), (v) => v / 32767);
    // a estampa é projetada de frente (ou de trás), sem perspetiva
    const uv = new Float32Array(nv * 2), k = (name === "back" ? -1 : 1) * head.s;
    for (let i = 0; i < nv; i++) { uv[i * 2] = (500 + pos[i * 3] * k) / 1000; uv[i * 2 + 1] = 1 - (head.y - pos[i * 3 + 1] * head.s) / 1000; }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("uv1", new THREE.BufferAttribute(new Uint16Array(buf, skip(nv * 4), nv * 2), 2, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, skip(ni * 2), ni), 1));
    out[name] = g;
  }
  return { front: out.front!, back: out.back!, base: out.base ?? null, detail, relief, scale: head.s, mid: head.y, mixed: head.mixed };
}

const loader = new THREE.TextureLoader();
async function texture(url: string, srgb: boolean) {
  const t = await loader.loadAsync(url);
  t.flipY = false; t.channel = 1; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function loadGarment(id: string): Promise<Built> {
  let hit = cache.get(id);
  if (hit) { cache.delete(id); cache.set(id, hit); return hit; }
  const at = `${import.meta.env.BASE_URL}models/${id}`;
  hit = Promise.all([
    fetch(`${at}.bin`).then((r) => { if (!r.ok) throw new Error(`model ${id}: ${r.status}`); return r.arrayBuffer(); }), texture(`${at}.webp`, true), texture(`${at}-n.webp`, false),
  ]).then(([b, d, n]) => parse(b, d, n));
  hit.catch(() => cache.delete(id));
  cache.set(id, hit);
  return hit;
}
