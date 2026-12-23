import "server-only";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { z } from "zod";
import seed from "@/data/seed.json";
import regions from "@/data/regions.json";
import type { Dataset, Entity, Index, MapImage, Source } from "@/lib/types";
import { buildIndex } from "@/lib/index-data";
import { all, one } from "./db";

const t3 = z.object({ pt: z.string().max(1500), en: z.string().max(1500), es: z.string().max(1500).optional() });
export const httpsUrl = z.url({ protocol: /^https$/ }).max(500);
/** Registo editado na administração. As fontes guardam-se por URL para sobreviverem a atualizações dos dados. */
export const overrideSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,80}$/),
  type: z.enum(["mission", "operation", "place", "vehicle", "item", "character", "secret", "trophy", "checklist", "activity", "guide"]),
  name: z.string().min(1).max(120), st: z.enum(["official", "gameplay", "community", "unconfirmed", "outdated"]),
  cat: z.string().max(40).optional(), ch: z.number().int().min(1).max(5).optional(),
  region: z.string().refine((r) => regions.some((x) => x.id === r)).optional(), county: z.enum(["mariana", "vice-dale", "kelly", "leonard", "lummox"]).optional(),
  tr: z.object({ pt: z.string().max(120).optional(), es: z.string().max(120).optional() }).optional(), note: t3.optional(), sp: z.number().optional(),
  xy: z.tuple([z.number().min(0).max(1090), z.number().min(0).max(1600)]).optional(), img: z.array(z.string().regex(/^[a-f0-9]{32}\.(png|jpg|webp)$/)).max(6).optional(),
  date: z.string().max(20).optional(), hidden: z.boolean().optional(), checked: z.iso.date(),
  sources: z.array(httpsUrl).min(1).max(10),
  d: z.looseObject({
    code: z.string().max(40).optional(), money: z.tuple([z.number(), z.number().nullable()]).optional(), real: z.string().max(80).optional(),
    register: z.number().optional(), sell: z.union([z.number(), z.string()]).optional(), storage: z.number().optional(), seats: z.number().optional(), price: z.number().optional(), slots: z.number().optional(),
  }).refine((d) => JSON.stringify(d).length < 20000),
});
export type Override = z.infer<typeof overrideSchema>;

interface Built { data: Dataset; ix: Index; body: Buffer; etag: string }
const g = globalThis as unknown as { __hubData?: Built };
export const invalidate = () => { g.__hubData = undefined; };

export function dataset(): Built {
  if (g.__hubData) return g.__hubData;
  const sources: Source[] = [...(seed.sources as Source[])];
  const at = new Map(sources.map((s, i) => [s.url, i]));
  const map = new Map((seed.entities as unknown as Entity[]).map((e) => [e.id, e]));
  for (const r of all<{ json: string }>("SELECT json FROM overrides")) {
    const o = JSON.parse(r.json) as Override;
    const { sources: urls, ...rest } = o;
    const src = urls.map((u) => {
      let i = at.get(u);
      if (i === undefined) { i = sources.push({ url: u, publisher: new URL(u).hostname.replace(/^www\./, ""), title: o.name, checked: o.checked }) - 1; at.set(u, i); }
      return i;
    });
    map.set(o.id, { ...rest, src } as unknown as Entity);
  }
  const mi = one<{ v: string }>("SELECT v FROM settings WHERE k='mapImage'");
  const core = { generatedAt: seed.generatedAt, gameVersion: one<{ v: string }>("SELECT v FROM settings WHERE k='gameVersion'")?.v ?? seed.gameVersion, sources, entities: [...map.values()].filter((e) => !e.hidden), regions: regions as Dataset["regions"], ...(mi ? { mapImage: JSON.parse(mi.v) as MapImage } : {}) };
  const version = createHash("sha256").update(JSON.stringify(core)).digest("hex").slice(0, 16);
  const data: Dataset = { version, ...core };
  g.__hubData = { data, ix: buildIndex(data), body: gzipSync(JSON.stringify(data)), etag: `"${version}"` };
  return g.__hubData;
}
