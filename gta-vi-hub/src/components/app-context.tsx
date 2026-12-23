"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import type { Dataset, Entity, Index, Lang } from "@/lib/types";
import { buildIndex } from "@/lib/index-data";
import { derive, type Json, type Player } from "@/lib/store";
import { chapterAfter } from "@/lib/progress";
import { put, setUser, uid, useKV, useLang } from "./client-store";

export interface Me { id: string; email: string; name: string; role: "user" | "mod" | "admin" }
export interface AppStatus { user: Me | null; ai: boolean; adminSetup: boolean }
interface Ctx {
  lang: Lang; L: (pt: string, en: string, es: string) => string;
  p: Player; ix: Index | null; dataError: boolean; status: AppStatus; online: boolean; refresh: () => Promise<void>; reloadData: () => Promise<void>;
  open: (id: string) => void; toast: (s: string) => void; message: string | null;
}
const C = createContext<Ctx | null>(null);
export const useApp = () => { const c = useContext(C); if (!c) throw new Error("AppProvider em falta"); return c; };

const NONE: AppStatus = { user: null, ai: false, adminSetup: false };
let depth = 0;
export function openEntity(id: string) {
  const u = new URL(location.href);
  if (u.searchParams.get("e") === id) return;
  u.searchParams.set("e", id);
  depth++;
  window.history.pushState(null, "", u);
}
export function closeEntity() {
  if (depth > 0) { const n = depth; depth = 0; window.history.go(-n); return; }
  const u = new URL(location.href); u.searchParams.delete("e"); window.history.replaceState(null, "", u);
}
export const resetDepth = () => { depth = 0; };

export function AppProvider({ children }: { children: React.ReactNode }) {
  const lang = useLang();
  const kv = useKV();
  const p = useMemo(() => derive(kv), [kv]);
  const [ix, setIx] = useState<Index | null>(null);
  const [dataError, setErr] = useState(false);
  const [status, setStatus] = useState<AppStatus>(NONE);
  const [online, setOnline] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const path = usePathname();

  const reloadData = useCallback(async () => {
    try {
      const r = await fetch("/api/data");
      if (!r.ok) throw new Error(String(r.status));
      setIx(buildIndex((await r.json()) as Dataset)); setErr(false);
    } catch { setErr(true); }
  }, []);
  const refresh = useCallback(async () => {
    try { const s = (await (await fetch("/api/status")).json()) as AppStatus; setStatus(s); setUser(s.user?.id ?? null); setOnline(true); }
    catch { setOnline(false); }
  }, []);
  useEffect(() => {
    // Carregamento inicial de dados externos.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reloadData(); void refresh();
    const on = () => { setOnline(true); void refresh(); }, off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, [reloadData, refresh]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { resetDepth(); }, [path]);
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(null), 3200); return () => clearTimeout(t); }, [message]);

  const value = useMemo<Ctx>(() => ({
    lang, L: (pt, en, es) => ({ pt, en, es })[lang], p, ix, dataError, status, online, refresh, reloadData, open: openEntity, toast: setMessage, message,
  }), [lang, p, ix, dataError, status, online, refresh, reloadData, message]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

/** Marca uma missão como feita e aplica só o que as fontes confirmam. */
export function useActions() {
  const { p, ix, L, toast } = useApp();
  const setMission = (e: Entity, s: "done" | "progress" | null) => {
    const ch: Record<string, Json> = { [`mission/${e.id}`]: s };
    if (s === "done") {
      const m = e.d.money;
      if (m && !p.pending.some((x) => x.ref === e.id) && !p.txns.some((x) => x.ref === e.id)) ch[`pending/${e.id}`] = { id: e.id, t: Date.now(), amount: m[0] || m[1] || 0, label: e.name, ref: e.id };
      if (e.d.cost) ch[`txn/cost-${e.id}`] = { id: `cost-${e.id}`, t: Date.now(), amount: -e.d.cost, label: e.name, ref: e.id };
      for (const i of ix?.byType.get("item") ?? []) if (i.d.from === e.id) ch[`item/${i.id}`] = 1;
      for (const g of ix?.byType.get("place") ?? []) if (g.cat === "garage" && g.d.after === e.id) ch[`garage/${g.id}`] = true;
      const next = ix && chapterAfter(e.id, p, ix);
      if (next) { ch.chapter = next; toast(L(`Capítulo ${next} desbloqueado`, `Chapter ${next} unlocked`, `Capítulo ${next} desbloqueado`)); }
      else toast(ch[`pending/${e.id}`] ? L("Concluída. Recompensa pendente em Finanças.", "Completed. Reward pending in Finance.", "Completada. Recompensa pendiente en Finanzas.") : L("Missão concluída", "Mission completed", "Misión completada"));
    } else {
      if (p.pending.some((x) => x.ref === e.id)) ch[`pending/${e.id}`] = null;
      if (p.txns.some((x) => x.id === `cost-${e.id}`)) ch[`txn/cost-${e.id}`] = null;
    }
    put(ch);
  };
  /** Descobertas e operações: o valor fica pendente até o jogador confirmar que o recebeu. */
  const complete = (e: Entity, on: boolean) => {
    const got = p.txns.some((x) => x.ref === e.id);
    const reward = e.type === "operation" || e.type === "secret" ? e.d.money : null;
    put({ [`found/${e.id}`]: on ? true : null, ...(reward && !got ? { [`pending/${e.id}`]: on ? { id: e.id, t: Date.now(), amount: reward[0], label: e.name, ref: e.id } : null } : {}) });
  };
  const txn = (amount: number, label: string, ref?: string) => { const id = uid(); put({ [`txn/${id}`]: { id, t: Date.now(), amount, label, ...(ref ? { ref } : {}) } }); };
  const addCar = (e: Entity) => { const id = uid(); put({ [`car/${id}`]: { id, vehicle: e.id, registered: false, t: Date.now(), ...(typeof e.d.sell === "number" ? { value: e.d.sell } : {}) } }); toast(L("Adicionado à garagem. Confirma lá o registo.", "Added to garage. Confirm registration there.", "Añadido al garaje. Confirma allí el registro.")); };
  const setBalance = (n: number) => { const d = n - p.balance; if (d) txn(d, L("Acerto de saldo", "Balance adjustment", "Ajuste de saldo")); };
  const toggle = (prefix: "fav" | "wish" | "visited" | "found" | "dest", id: string) => put({ [`${prefix}/${id}`]: p[prefix][id] ? null : true });
  return { setMission, complete, addCar, txn, setBalance, toggle };
}
