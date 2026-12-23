"use client";
import { useSyncExternalStore } from "react";
import { isKV, mergeKV, type Json, type KV } from "@/lib/store";
import type { Lang } from "@/lib/types";

const EMPTY: KV = {};
let kv: KV = EMPTY;
let dirty = new Set<string>();
let loaded = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function read(k: string): unknown { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } }
function save() {
  try { localStorage.setItem("hub.kv", JSON.stringify(kv)); localStorage.setItem("hub.dirty", JSON.stringify([...dirty])); storageOk = true; }
  catch { storageOk = false; }
}
export let storageOk = true;
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  const raw = read("hub.kv");
  if (isKV(raw)) kv = raw;
  const d = read("hub.dirty");
  dirty = new Set(Array.isArray(d) ? (d as string[]) : Object.keys(kv));
  window.addEventListener("storage", (e) => {
    if (e.key === "hub.kv") { const n = read("hub.kv"); if (isKV(n)) { kv = mergeKV(kv, n); emit(); } }
    if (e.key === "hub.lang") emit();
  });
}

/** Grava uma ou mais chaves. null apaga (fica registado para sincronizar). */
export function put(changes: Record<string, Json>) {
  load();
  const t = Date.now();
  const next = { ...kv };
  for (const [k, v] of Object.entries(changes)) { next[k] = [v, Math.max(t, (kv[k]?.[1] ?? 0) + 1)]; dirty.add(k); }
  kv = next; save(); emit(); scheduleSync();
}
export const uid = () => crypto.getRandomValues(new Uint32Array(2)).reduce((s, n) => s + n.toString(36), "");
export const getKV = () => { load(); return kv; };
export function replaceAll(next: KV) { kv = next; dirty = new Set(Object.keys(next)); save(); emit(); scheduleSync(); }

export function useKV(): KV {
  return useSyncExternalStore((f) => { load(); subs.add(f); return () => subs.delete(f); }, getKV, () => EMPTY);
}
export function useHydrated() {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

const LANGS: Lang[] = ["pt", "en", "es"];
function lang(): Lang {
  const s = localStorage.getItem("hub.lang") as Lang | null;
  if (s && LANGS.includes(s)) return s;
  const n = navigator.language.slice(0, 2) as Lang;
  return LANGS.includes(n) ? n : "pt";
}
export function useLang(): Lang {
  const l = useSyncExternalStore((f) => { load(); subs.add(f); return () => subs.delete(f); }, lang, () => "pt" as Lang);
  return l;
}
export function setLang(l: Lang) { try { localStorage.setItem("hub.lang", l); } catch { /* sem armazenamento */ } document.documentElement.lang = l; emit(); }

/* Sincronização */
export type SyncState = "off" | "idle" | "syncing" | "offline" | "error";
let sync: SyncState = "off";
let userId: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const setSync = (s: SyncState) => { if (sync !== s) { sync = s; emit(); } };
export const useSync = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => sync, () => "off" as SyncState);

export function setUser(id: string | null) {
  load();
  if (id === userId) return;
  userId = id;
  if (!id) { setSync("off"); return; }
  const owner = localStorage.getItem("hub.owner");
  // Outra conta no mesmo telemóvel: não mistura o progresso das duas.
  if (owner && owner !== id) { kv = EMPTY; dirty = new Set(); }
  else if (!owner) dirty = new Set(Object.keys(kv));
  try { localStorage.setItem("hub.owner", id); } catch { /* sem armazenamento */ }
  save(); emit(); void syncNow();
}
function scheduleSync() { if (!userId) return; clearTimeout(timer); timer = setTimeout(() => void syncNow(), 1200); }
let running = false;
export async function syncNow() {
  if (!userId || running) return;
  running = true; setSync("syncing");
  const sent = [...dirty].filter((k) => kv[k]);
  const part = Object.fromEntries(sent.map((k) => [k, kv[k]]));
  const who = userId;
  try {
    const r = await fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kv: part }) });
    if (!r.ok) { setSync(r.status === 401 ? "off" : "error"); return; }
    const { kv: remote } = (await r.json()) as { kv: KV };
    if (who !== userId) return;
    for (const k of sent) if (kv[k] && kv[k][1] <= part[k][1]) dirty.delete(k);
    kv = mergeKV(kv, remote); save(); setSync("idle"); emit();
    if (dirty.size) scheduleSync();
  } catch { setSync("offline"); } finally { running = false; }
}
if (typeof window !== "undefined") {
  window.addEventListener("online", () => void syncNow());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void syncNow(); });
}
