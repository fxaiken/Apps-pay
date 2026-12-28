import { useSyncExternalStore } from "react";
import { setLang } from "./i18n";
import type { Board, Brand, Favourite, Media, Order, Product, Project, Settings } from "./types";

export type State = {
  projects: Project[]; boards: Board[]; media: Media[]; favourites: Favourite[]; brands: Brand[]; products: Product[]; orders: Order[]; settings: Settings;
};
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const empty: State = {
  projects: [], boards: [], media: [], favourites: [], brands: [], products: [], orders: [],
  settings: { onboarded: false, lang: "", currency: "MZN", brand: "", printer: "", geminiKey: "", imageModel: "gemini-3.1-flash-image", videoModel: "veo-3.1-generate-preview", address: { name: "", phone: "", street: "", city: "", country: "" } },
};
let state: State = empty;
const subs = new Set<() => void>();
export const getState = () => state;
export const useStore = <T,>(pick: (s: State) => T): T => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => pick(state));

let dbp: Promise<IDBDatabase> | null = null;
const db = () => (dbp ??= new Promise((res, rej) => {
  const r = indexedDB.open("alinhavo", 1);
  r.onupgradeneeded = () => { r.result.createObjectStore("state"); r.result.createObjectStore("assets"); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
async function idb<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction(store, mode), rq = fn(tx.objectStore(store));
    tx.oncomplete = () => res(rq.result); tx.onerror = tx.onabort = () => rej(tx.error ?? rq.error);
  });
}

export async function load() {
  const next = { ...empty };
  for (const k of Object.keys(empty) as (keyof State)[]) {
    const v = await idb("state", "readonly", (s) => s.get(k));
    if (v !== undefined) Object.assign(next, { [k]: k === "settings" ? { ...empty.settings, ...v } : v });
  }
  state = next;
  if (state.settings.lang) setLang(state.settings.lang);
}
let onError: (e: unknown) => void = () => {};
export const onSaveError = (f: typeof onError) => { onError = f; };

/** Altera o estado e grava só o que mudou. */
export function update(fn: (s: State) => Partial<State>) {
  const patch = fn(state);
  state = { ...state, ...patch };
  subs.forEach((f) => f());
  for (const [k, v] of Object.entries(patch)) idb("state", "readwrite", (s) => s.put(v, k)).catch(onError);
}
type Lists = Omit<State, "settings">;
export function put<K extends keyof Lists>(key: K, item: Lists[K][number]) {
  update((s) => {
    const list = s[key] as { id: string }[];
    return { [key]: list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list] } as Partial<State>;
  });
}
export const drop = (key: keyof Lists, id: string) => update((s) => ({ [key]: (s[key] as { id: string }[]).filter((x) => x.id !== id) }) as Partial<State>);
export const setSettings = (p: Partial<Settings>) => { if (p.lang) setLang(p.lang); update((s) => ({ settings: { ...s.settings, ...p } })); };

// ---- ficheiros (imagens e vídeos) ----
const urls = new Map<string, string>();
const images = new Map<string, HTMLImageElement>();
const waiting = new Map<string, Set<() => void>>();

export async function saveAsset(b: Blob): Promise<string> { const id = uid(); await idb("assets", "readwrite", (s) => s.put(b, id)); return id; }
export const getAsset = (id: string) => idb<Blob | undefined>("assets", "readonly", (s) => s.get(id));
export async function assetUrl(id: string): Promise<string> {
  const hit = urls.get(id); if (hit) return hit;
  const b = await getAsset(id); if (!b) return "";
  const u = URL.createObjectURL(b); urls.set(id, u); return u;
}
export function cachedImage(id: string, ready: () => void): HTMLImageElement | null {
  const hit = images.get(id); if (hit) return hit;
  const w = waiting.get(id); if (w) { w.add(ready); return null; }
  waiting.set(id, new Set([ready]));
  void assetUrl(id).then((u) => {
    const im = new Image();
    const done = () => { const f = waiting.get(id); waiting.delete(id); f?.forEach((x) => x()); };
    im.onload = () => { images.set(id, im); done(); }; im.onerror = done; im.src = u;
  });
  return null;
}

const toData = (b: Blob) => new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(b); });

/** Cópia de segurança completa. A chave da IA fica de fora de propósito. */
export async function exportBackup(): Promise<Blob> {
  const keys = await idb("assets", "readonly", (s) => s.getAllKeys());
  const assets: Record<string, string> = {};
  for (const k of keys) { const b = await getAsset(String(k)); if (b) assets[String(k)] = await toData(b); }
  return new Blob([JSON.stringify({ app: "alinhavo", v: 1, state: { ...state, settings: { ...state.settings, geminiKey: "" } }, assets })], { type: "application/json" });
}
export async function importBackup(text: string): Promise<void> {
  const j = JSON.parse(text) as { app?: string; state?: Partial<State>; assets?: Record<string, string> };
  if (j.app !== "alinhavo" || !j.state) throw new Error("backup");
  for (const [k, v] of Object.entries(j.assets ?? {})) { const b = await (await fetch(v)).blob(); await idb("assets", "readwrite", (s) => s.put(b, k)); }
  const src = j.state;
  // junta ao que já existe: a versão importada ganha quando o id coincide
  update((s) => {
    const out: Partial<State> = {};
    for (const k of ["projects", "boards", "media", "favourites", "brands", "products", "orders"] as const) {
      const inc = (src[k] ?? []) as { id: string }[], ids = new Set(inc.map((x) => x.id));
      Object.assign(out, { [k]: [...inc, ...(s[k] as { id: string }[]).filter((x) => !ids.has(x.id))] });
    }
    out.settings = { ...s.settings, ...src.settings, geminiKey: s.settings.geminiKey, onboarded: true };
    return out;
  });
}
