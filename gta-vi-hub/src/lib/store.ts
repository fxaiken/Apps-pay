/**
 * Progresso do jogador: mapa plano chave → [valor, instante].
 * A fusão entre dispositivos é "a escrita mais recente ganha" por chave,
 * por isso dois dispositivos offline não apagam o progresso um do outro.
 */
export type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
export type KV = Record<string, [Json, number]>;

export const KEY_RE = /^[a-z]{2,12}(\/[A-Za-z0-9_.:-]{1,80})?$/;
export const MAX_KEYS = 6000;

export function mergeKV(a: KV, b: KV): KV {
  const out: KV = { ...a };
  for (const [k, v] of Object.entries(b)) if (!out[k] || v[1] > out[k][1]) out[k] = v;
  return out;
}

export function isKV(x: unknown): x is KV {
  if (typeof x !== "object" || x === null || Array.isArray(x)) return false;
  const es = Object.entries(x);
  return es.length <= MAX_KEYS && es.every(([k, v]) => KEY_RE.test(k) && Array.isArray(v) && v.length === 2 && typeof v[1] === "number" && Number.isFinite(v[1]));
}

export interface Txn { id: string; t: number; amount: number; label: string; ref?: string }
export interface Pending { id: string; t: number; amount: number; label: string; ref?: string }
export interface Goal { id: string; label: string; target: number }
export interface Expense { id: string; label: string; amount: number }
export interface OwnedCar { id: string; vehicle: string; nick?: string; value?: number; paid?: number; personal?: "jason" | "lucia"; registered: boolean; t: number }
export interface Loot { id: string; label: string; kind: "narcotics" | "jewelry" | "bills" | "other"; value: number }
export interface CustomOp { id: string; name: string; targets: string[]; objectives: string; done: string[] }
export interface PlanTask { id: string; ref?: string; label?: string; min: number; done?: boolean }
export interface Plan { goal: string; minutes: number; tasks: PlanTask[]; t: number }

export type Progress = "progress" | "done";
export interface Player {
  platform: "ps5" | "xbox"; chapter: number; rel: number; onboarded: boolean; spoilers: boolean; name: string;
  missions: Record<string, Progress>; found: Record<string, boolean>; visited: Record<string, boolean>;
  fav: Record<string, boolean>; wish: Record<string, boolean>; dest: Record<string, boolean>;
  counts: Record<string, number>; items: Record<string, number>; checks: Record<string, boolean>;
  garages: Record<string, boolean>; times: Record<string, number>;
  txns: Txn[]; pending: Pending[]; goals: Goal[]; expenses: Expense[]; cars: OwnedCar[]; loot: Loot[];
  customOps: CustomOp[]; plan: Plan | null; balance: number;
}

function obj<T>(kv: KV, prefix: string): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [k, [v]] of Object.entries(kv)) if (v !== null && k.startsWith(prefix + "/")) out[k.slice(prefix.length + 1)] = v as T;
  return out;
}
function list<T extends { id: string }>(kv: KV, prefix: string): T[] {
  return Object.values(obj<T>(kv, prefix)).filter((x) => typeof x === "object" && x !== null);
}
const num = (v: Json | undefined, d: number, lo: number, hi: number) => (typeof v === "number" && v >= lo && v <= hi ? v : d);

export function derive(kv: KV): Player {
  const g = (k: string): Json | undefined => kv[k]?.[0] ?? undefined;
  const txns = list<Txn>(kv, "txn").sort((a, b) => b.t - a.t);
  return {
    platform: g("platform") === "xbox" ? "xbox" : "ps5",
    chapter: num(g("chapter"), 1, 1, 5), rel: num(g("rel"), 1, 0, 3),
    onboarded: g("onboarded") === true, spoilers: g("spoilers") === true, name: typeof g("name") === "string" ? (g("name") as string) : "",
    missions: obj(kv, "mission"), found: obj(kv, "found"), visited: obj(kv, "visited"), fav: obj(kv, "fav"), wish: obj(kv, "wish"),
    dest: obj(kv, "dest"), counts: obj(kv, "count"), items: obj(kv, "item"), checks: obj(kv, "check"), garages: obj(kv, "garage"),
    times: obj(kv, "time"), txns, pending: list<Pending>(kv, "pending").sort((a, b) => b.t - a.t), goals: list<Goal>(kv, "goal"),
    expenses: list<Expense>(kv, "expense"), cars: list<OwnedCar>(kv, "car").sort((a, b) => a.t - b.t), loot: list<Loot>(kv, "loot"),
    customOps: list<CustomOp>(kv, "customop"), plan: (g("plan") as unknown as Plan) ?? null,
    balance: txns.reduce((s, x) => s + (Number.isFinite(x.amount) ? x.amount : 0), 0),
  };
}
