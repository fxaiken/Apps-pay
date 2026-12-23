import type { Entity, EntityType, Index } from "./types.ts";
import { norm } from "./text.ts";

/** Sinónimos → termos presentes nos dados. */
const SYN: Record<string, string> = {
  "g wagon": "dubsta", gwagon: "dubsta", "classe g": "dubsta", "g class": "dubsta", "g63": "dubsta", lambo: "lamborghini", "range": "range rover",
  huracan: "tempesta", urus: "toros", carro: "vehicle", carros: "vehicle", coche: "vehicle", coches: "vehicle", cars: "vehicle", car: "vehicle",
  mota: "bike", motas: "bike", moto: "bike", motos: "bike", ginasio: "gym", gimnasio: "gym", ginasios: "gym", gimnasios: "gym", banco: "bank", bancos: "bank",
  joalharia: "jewelry", joalharias: "jewelry", joyeria: "jewelry", joyerias: "jewelry", joias: "jewelry", joyas: "jewelry", armas: "guns", arma: "guns", garagem: "garage", garagens: "garage", garaje: "garage",
  relogio: "watch", relogios: "watch", reloj: "watch", relojes: "watch", cofre: "safe", cofres: "safe", laboratorio: "lab", laboratorios: "lab", roupa: "clothing", ropa: "clothing",
  missao: "mission", missoes: "mission", mision: "mission", misiones: "mission", trofeu: "trophy", trofeus: "trophy", trofeo: "trophy", multibanco: "atm", cajero: "atm", oficina: "modshop",
  penhores: "pawn", empeno: "pawn", helicoptero: "aircraft", aviao: "aircraft", avion: "aircraft",
};

const cache = new WeakMap<Index, Map<string, { name: string; all: string }>>();
function docs(ix: Index) {
  let m = cache.get(ix);
  if (m) return m;
  m = new Map();
  for (const e of ix.data.entities) {
    const name = norm([e.name, e.tr?.pt, e.tr?.es, e.d.real].filter(Boolean).join(" "));
    const reg = e.region ? ix.region.get(e.region)?.name : "";
    const all = norm([name, reg, e.county, e.type, e.cat, e.d.task, e.d.gang, e.d.kw, e.d.standout, e.d.giver, e.note?.pt, e.note?.en, e.note?.es, e.d.tracker === "none" ? "no tracker" : ""].filter(Boolean).join(" "));
    m.set(e.id, { name, all });
  }
  cache.set(ix, m);
  return m;
}

export interface Hit { e: Entity; score: number }
export function search(ix: Index, query: string, opts: { types?: EntityType[]; limit?: number } = {}): Hit[] {
  let q = norm(query);
  if (!q) return [];
  for (const [a, b] of Object.entries(SYN)) if (a.includes(" ")) q = q.replace(a, b);
  const words = q.split(" ").filter(Boolean);
  const d = docs(ix);
  const hits: Hit[] = [];
  for (const e of ix.data.entities) {
    if (e.hidden || (opts.types && !opts.types.includes(e.type))) continue;
    const { name, all } = d.get(e.id)!;
    let score = name === q ? 100 : name.startsWith(q) ? 40 : ` ${name}`.includes(` ${q}`) ? 25 : 0;
    let ok = true;
    for (const w of words) {
      const s = SYN[w];
      const hit = [w, ...(s ? [s] : [])].reduce((best, t) => {
        const v = ` ${name} `.includes(` ${t} `) ? 12 : ` ${name}`.includes(` ${t}`) ? 8 : ` ${all}`.includes(` ${t}`) ? 4 : t.length > 3 && all.includes(t) ? 1 : 0;
        return Math.max(best, v);
      }, 0);
      if (!hit) { ok = false; break; }
      score += hit;
    }
    if (ok) hits.push({ e, score: score + (e.type === "guide" ? 2 : 0) + (e.cat === "standout" ? -1 : 0) });
  }
  return hits.sort((a, b) => b.score - a.score || a.e.name.localeCompare(b.e.name)).slice(0, opts.limit ?? 40);
}
