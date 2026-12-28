import * as THREE from "three";

export type Side = "front" | "back";
export type Tone = "base" | "rib" | "trim" | "metal";
export type Built = { front: THREE.BufferGeometry; back: THREE.BufferGeometry; extras: { geo: THREE.BufferGeometry; tone: Tone }[] };

const cache = new Map<string, Promise<Built>>();

/** Lê uma peça já cosida e vestida por `models/bake.py`. */
function parse(buf: ArrayBuffer): Built {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as [Side | Tone, number, number][];
  let o = 4 + n;
  const skip = (bytes: number) => { const at = o; o += bytes + (-bytes & 3); return at; };
  const out: Partial<Record<Side, THREE.BufferGeometry>> = {}, extras: Built["extras"] = [];
  for (const [name, nv, ni] of head) {
    const g = new THREE.BufferGeometry(), panel = name === "front" || name === "back";
    const pos = new Int16Array(buf, skip(nv * 6), nv * 3), p = new Float32Array(nv * 3);
    for (let i = 0; i < p.length; i++) p[i] = pos[i] / 8000;
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    // três valores de 16 bits por vértice não ficam alinhados a 4 bytes: a GPU recebe floats
    const nor = new Int16Array(buf, skip(nv * 6), nv * 3), q = new Float32Array(nv * 3);
    for (let i = 0; i < q.length; i++) q[i] = nor[i] / 32767;
    g.setAttribute("normal", new THREE.BufferAttribute(q, 3));
    g.setAttribute("uv", panel ? new THREE.BufferAttribute(new Uint16Array(buf, skip(nv * 4), nv * 2), 2, true) : new THREE.BufferAttribute(new Float32Array(buf, skip(nv * 8), nv * 2), 2));
    const ao = new Uint8Array(buf, skip(nv), nv), c = new Uint8Array(nv * 4);
    for (let i = 0; i < nv; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 255 * Math.min(1, 0.22 + 0.86 * (ao[i] / 255) ** 0.85); c[i * 4 + 3] = 255; }
    g.setAttribute("color", new THREE.BufferAttribute(c, 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, skip(ni * 2), ni), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    if (panel) out[name] = g; else extras.push({ geo: g, tone: name });
  }
  return { front: out.front!, back: out.back!, extras };
}

export function loadGarment(id: string): Promise<Built> {
  let hit = cache.get(id);
  if (!hit) {
    hit = fetch(`${import.meta.env.BASE_URL}models/${id}.bin`).then((r) => { if (!r.ok) throw new Error(`model ${id}: ${r.status}`); return r.arrayBuffer(); }).then(parse);
    hit.catch(() => cache.delete(id));
    cache.set(id, hit);
  }
  return hit;
}
