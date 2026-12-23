/** Substitui next/navigation: a página vai no #hash (ex.: #map--car-x) e os restantes parâmetros ficam em memória. */
import { useMemo, useSyncExternalStore } from "react";
interface Loc { path: string; params: string; e: string }
const parse = (h: string): Pick<Loc, "path" | "e"> => { const [p, e = ""] = h.replace(/^#/, "").split("--"); return { path: p && p !== "home" ? `/${p}` : "/", e }; };
const hashOf = (l: Loc) => `#${l.path.slice(1) || "home"}${l.e ? `--${l.e}` : ""}`;
let cur: Loc = { ...parse(location.hash), params: "" };
const subs = new Set<() => void>();
const set = (l: Loc) => { const moved = l.path !== cur.path; cur = l; subs.forEach((f) => f()); if (moved) window.scrollTo(0, 0); };
window.addEventListener("hashchange", () => { if (location.hash === hashOf(cur)) return; const n = parse(location.hash); set({ ...n, params: n.path === cur.path ? cur.params : "" }); });
export function go(href: string, replace = false) {
  const u = new URL(href, "https://x.invalid"); const e = u.searchParams.get("e") ?? ""; u.searchParams.delete("e");
  set({ path: u.pathname, params: u.searchParams.toString(), e });
  try { if (replace) history.replaceState(null, "", hashOf(cur)); else location.hash = hashOf(cur); } catch { /* o ecrã muda na mesma */ }
}
export const setEntity = (e: string, replace = false) => go(`${cur.path}?${cur.params}${cur.params ? "&" : ""}${e ? `e=${e}` : ""}`, replace);
const use = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => cur);
export const usePathname = () => use().path;
export function useSearchParams() { const l = use(); return useMemo(() => { const p = new URLSearchParams(l.params); if (l.e) p.set("e", l.e); return p; }, [l]); }
const router = { push: (h: string) => go(h), replace: (h: string) => go(h, true) };
export const useRouter = () => router;
