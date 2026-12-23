import { readFileSync } from "node:fs";
import { buildIndex } from "../../src/lib/index-data.ts";
import { derive, type KV, type Json } from "../../src/lib/store.ts";
import type { Dataset } from "../../src/lib/types.ts";
const read = (f: string) => JSON.parse(readFileSync(new URL(`../../src/data/${f}`, import.meta.url), "utf8"));
export const data: Dataset = { version: "t", ...read("seed.json"), regions: read("regions.json") };
export const ix = buildIndex(data);
export const player = (o: Record<string, Json> = {}) => derive(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [v, 1]])) as KV);
