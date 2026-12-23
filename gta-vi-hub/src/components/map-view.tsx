"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Heart, Layers, List, Minus, Navigation, Plus, X } from "lucide-react";
import type { Entity } from "@/lib/types";
import shape from "@/data/shape.json";
import { cluster, H, pins, route, W, type Cluster } from "@/lib/geo";
import { search } from "@/lib/search";
import { title } from "@/lib/text";
import { available, hiddenBySpoiler, vehicleChapter } from "@/lib/progress";
import { useActions, useApp } from "./app-context";
import { EntityRow, useArea } from "./entity";
import { cat, COUNTY } from "./labels";
import { Button, Chip, cx, Row, Sheet } from "./ui";

type Group = { id: string; t: [string, string, string]; c: string; f: (e: Entity) => boolean };
const by = (...k: string[]) => (e: Entity) => !!e.cat && k.includes(e.cat);
const GROUPS: Group[] = [
  { id: "missions", t: ["Missões principais", "Main missions", "Misiones principales"], c: "#ff86bb", f: (e) => e.type === "mission" && (e.d.kind === "main" || e.d.kind === "task") },
  { id: "side", t: ["Missões secundárias", "Side missions", "Misiones secundarias"], c: "#d9a4ff", f: (e) => e.type === "mission" && !(e.d.kind === "main" || e.d.kind === "task") },
  { id: "bank", t: ["Bancos", "Banks", "Bancos"], c: "#7ee0a8", f: (e) => e.type === "operation" && by("bank", "vault", "payday")(e) },
  { id: "jewelry", t: ["Joalharias e penhores", "Jewelers and pawn", "Joyerías y empeños"], c: "#8fe3f0", f: by("jewelry", "pawn") },
  { id: "atm", t: ["Multibancos", "ATMs", "Cajeros"], c: "#a8e68c", f: by("atm") },
  { id: "lab", t: ["Laboratórios", "Labs", "Laboratorios"], c: "#c4f06a", f: by("lab") },
  { id: "gang", t: ["Gangues", "Gangs", "Bandas"], c: "#ff9a76", f: by("gang") },
  { id: "safe", t: ["Cofres", "Safes", "Cajas fuertes"], c: "#ffd76a", f: by("safe") },
  { id: "money", t: ["Dinheiro escondido", "Hidden money", "Dinero oculto"], c: "#b8f28a", f: by("hiddenmoney") },
  { id: "rare", t: ["Veículos raros", "Rare vehicles", "Vehículos raros"], c: "#ffb457", f: (e) => e.type === "vehicle" && e.cat === "standout" },
  { id: "notracker", t: ["Sem localizador", "No tracker", "Sin rastreador"], c: "#ffcf8a", f: (e) => e.type === "vehicle" && (e.d.tracker === "none" || !!e.d.trackerSpot) },
  { id: "dealer", t: ["Stands e compradores", "Dealers and buyers", "Concesionarios"], c: "#79b8ff", f: by("dealership", "cardealer") },
  { id: "garage", t: ["Garagens", "Garages", "Garajes"], c: "#9fb4ff", f: by("garage") },
  { id: "spray", t: ["Pay 'n' Spray e oficinas", "Pay 'n' Spray and shops", "Pay 'n' Spray y talleres"], c: "#6cc7ff", f: by("paynspray", "modshop") },
  { id: "clothing", t: ["Roupa e cabelo", "Clothing and hair", "Ropa y pelo"], c: "#ff9fd0", f: by("clothing", "salon") },
  { id: "guns", t: ["Armas", "Guns", "Armas"], c: "#ff7a7a", f: (e) => by("guns")(e) || (e.type === "item" && e.cat === "weapon") },
  { id: "gym", t: ["Ginásios", "Gyms", "Gimnasios"], c: "#ffa35c", f: by("gym") },
  { id: "food", t: ["Restaurantes e bares", "Restaurants and bars", "Restaurantes y bares"], c: "#ffc46b", f: by("restaurant", "bar") },
  { id: "club", t: ["Discotecas", "Nightclubs", "Discotecas"], c: "#c58bff", f: by("nightclub") },
  { id: "home", t: ["Casas", "Homes", "Casas"], c: "#e8e2f2", f: by("home") },
  { id: "people", t: ["Personagens", "Characters", "Personajes"], c: "#ffe08a", f: (e) => e.type === "character" },
  { id: "fence", t: ["Recetadores", "Fences", "Peristas"], c: "#f59bff", f: by("fence") },
  { id: "secret", t: ["Segredos", "Secrets", "Secretos"], c: "#8af0d5", f: (e) => e.type === "secret" && !by("hiddenmoney", "couple", "collectible")(e) },
  { id: "collect", t: ["Colecionáveis e relógios", "Collectibles and watches", "Coleccionables y relojes"], c: "#9af0ff", f: by("collectible", "watch") },
  { id: "couple", t: ["Atividades de casal", "Couple activities", "Actividades de pareja"], c: "#ff6fa5", f: (e) => e.cat === "couple" || e.cat === "golf" || !!e.d.couple },
  { id: "travel", t: ["Aviões e ferries", "Aircraft and ferries", "Aviones y ferris"], c: "#a9c7ff", f: by("aircraft", "transport") },
];
const LAND: Record<string, string> = { mariana: "#2b2145", "vice-dale": "#3d1f47", kelly: "#27284a", leonard: "#33244f", lummox: "#22294a" };
const LABEL: [string, number, number][] = [["mariana", 470, 1020], ["vice-dale", 640, 735], ["kelly", 420, 620], ["leonard", 830, 450], ["lummox", 560, 225]];
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export function MapView() {
  const { ix, p, lang, L, open } = useApp(); const act = useActions(); const area = useArea();
  const sp = useSearchParams(); const focus = sp.get("focus");
  const [on, setOn] = useState<string[]>(["missions", "bank", "rare", "garage", "fence"]);
  const [only, setOnly] = useState<"" | "mine" | "fav" | "new" | "dest">("");
  const [q, setQ] = useState(""); const [panel, setPanel] = useState<"layers" | "list" | "route" | null>(null);
  const [pick, setPick] = useState<Cluster | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 390, h: 640 });
  const [view, setView] = useState<{ x: number; y: number; k: number } | null>(null);
  const ptr = useRef(new Map<number, { x: number; y: number }>()); const moved = useRef(0);

  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([r]) => setSize({ w: r.contentRect.width, h: r.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const min = Math.min(size.w / W, size.h / H) * 0.95;
  const base = useMemo(() => {
    const t = focus ? ix?.byId.get(focus) : undefined;
    if (t && ix) { const [f] = pins([t], ix); if (f) { const k = 1.7; return { k, x: size.w / 2 - f.x * k, y: size.h * 0.42 - f.y * k }; } }
    const k = Math.max(min, Math.min(size.w / W, 0.9)); return { k, x: (size.w - W * k) / 2, y: size.h < H * k ? size.h * 0.45 - 850 * k : (size.h - H * k) / 2 };
  }, [focus, ix, size, min]);
  const v = view ?? base;
  const zoom = (f: number, cx0 = size.w / 2, cy0 = size.h / 2) => setView((o) => { const a = o ?? base; const k = clamp(a.k * f, min, 9); return { k, x: cx0 - ((cx0 - a.x) / a.k) * k, y: cy0 - ((cy0 - a.y) / a.k) * k }; });
  const pan = (dx: number, dy: number) => setView((o) => { const a = o ?? base; return { k: a.k, x: clamp(a.x + dx, size.w * 0.4 - W * a.k, size.w * 0.6), y: clamp(a.y + dy, size.h * 0.4 - H * a.k, size.h * 0.6) }; });
  const zoomRef = useRef(zoom); useEffect(() => { zoomRef.current = zoom; });
  useEffect(() => {
    const el = box.current; if (!el) return;
    const w = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoomRef.current(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top); };
    el.addEventListener("wheel", w, { passive: false }); return () => el.removeEventListener("wheel", w);
  }, []);

  const mapped = useMemo(() => (ix ? ix.data.entities.filter((e) => e.region || e.xy) : []), [ix]);
  const shown = useMemo(() => {
    if (!ix) return [];
    let r = q.trim() ? search(ix, q, { limit: 400 }).map((h) => h.e).filter((e) => e.region || e.xy) : only === "dest" || only === "fav" ? mapped : mapped.filter((e) => GROUPS.some((g) => on.includes(g.id) && g.f(e)));
    if (only === "mine") r = r.filter((e) => available(e, p, ix) !== "no" && (e.type !== "vehicle" || vehicleChapter(e) !== undefined));
    if (only === "fav") r = r.filter((e) => p.fav[e.id]);
    if (only === "new") r = r.filter((e) => !p.visited[e.id] && !p.found[e.id]);
    if (only === "dest") r = r.filter((e) => p.dest[e.id]);
    const t = focus ? ix.byId.get(focus) : undefined;
    if (t && !r.includes(t) && !q) r = [t, ...r];
    return r;
  }, [ix, mapped, on, only, q, p, focus]);
  const color = (e: Entity) => GROUPS.find((g) => on.includes(g.id) && g.f(e))?.c ?? GROUPS.find((g) => g.f(e))?.c ?? "#fff";
  const all = useMemo(() => (ix ? pins(shown, ix) : []), [shown, ix]);
  const cl = useMemo(() => cluster(all, 30 / v.k), [all, v.k]);
  const stops = useMemo(() => (ix ? route(pins(mapped.filter((e) => p.dest[e.id]), ix)) : { order: [], km: 0 }), [ix, mapped, p.dest]);
  if (!ix) return null;

  const down = (e: React.PointerEvent) => { ptr.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved.current = 0; };
  const move = (e: React.PointerEvent) => {
    const old = ptr.current.get(e.pointerId); if (!old) return;
    const now = { x: e.clientX, y: e.clientY }; const others = [...ptr.current.entries()].filter(([id]) => id !== e.pointerId);
    moved.current += Math.hypot(now.x - old.x, now.y - old.y);
    if (moved.current > 6 && !box.current?.hasPointerCapture(e.pointerId)) box.current?.setPointerCapture(e.pointerId);
    if (others.length) { const o = others[0][1]; const r = box.current!.getBoundingClientRect(); zoom(Math.hypot(now.x - o.x, now.y - o.y) / Math.max(1, Math.hypot(old.x - o.x, old.y - o.y)), (now.x + o.x) / 2 - r.left, (now.y + o.y) / 2 - r.top); pan((now.x - old.x) / 2, (now.y - old.y) / 2); }
    else pan(now.x - old.x, now.y - old.y);
    ptr.current.set(e.pointerId, now);
  };
  const up = (e: React.PointerEvent) => ptr.current.delete(e.pointerId);
  const key = (e: React.KeyboardEvent) => { if (e.target !== e.currentTarget) return; const s = 60; const m: Record<string, () => void> = { ArrowLeft: () => pan(s, 0), ArrowRight: () => pan(-s, 0), ArrowUp: () => pan(0, s), ArrowDown: () => pan(0, -s), "+": () => zoom(1.3), "=": () => zoom(1.3), "-": () => zoom(1 / 1.3) }; if (m[e.key]) { e.preventDefault(); m[e.key](); } };
  const tap = (c: Cluster) => { if (moved.current > 6) return; if (c.pins.length === 1) open(c.pins[0].e.id); else if (c.pins.length > 12 && v.k < 4) zoom(2, c.x * v.k + v.x, c.y * v.k + v.y); else setPick(c); };
  const T = (t: [string, string, string]) => L(...t);
  const inView = (x: number, y: number) => { const a = x * v.k + v.x, b = y * v.k + v.y; return a > -30 && b > -30 && a < size.w + 30 && b < size.h + 30; };
  const labels = ix.data.regions.filter((r) => !r.broad && v.k > 0.95 && inView(r.x, r.y));

  return (
    <div className="relative h-[calc(100dvh-3.75rem-3.5rem-env(safe-area-inset-bottom)-env(safe-area-inset-top))] overflow-hidden lg:h-[calc(100dvh-3.75rem)]">
      <h1 className="sr-only">{L("Mapa de Leonida", "Map of Leonida", "Mapa de Leonida")}</h1>
      <div ref={box} tabIndex={0} role="application" aria-label={L("Mapa. Setas para mover, + e − para aproximar.", "Map. Arrow keys to move, + and − to zoom.", "Mapa. Flechas para mover, + y − para acercar.")} onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className="absolute inset-0 z-0 cursor-grab touch-none select-none bg-[#0c1430] active:cursor-grabbing">
        <svg width={size.w} height={size.h} className="block" aria-hidden>
          <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`}>
            {ix.data.mapImage ? <image href={ix.data.mapImage.url} width={W} height={H} preserveAspectRatio="none" /> : <>
              <path d={shape.coast} fill="none" stroke="#3b4f9a" strokeOpacity=".28" strokeWidth="26" strokeLinejoin="round" />
              <path d={shape.coast} fill="none" stroke="#5a6fc4" strokeOpacity=".3" strokeWidth="11" strokeLinejoin="round" />
              {Object.entries(shape.counties).map(([k, d]) => <path key={k} d={d} fill={LAND[k]} />)}
              <path d={shape.coast} fill="none" stroke="#ff9f8a" strokeOpacity=".6" strokeWidth={1.6 / Math.sqrt(v.k)} strokeLinejoin="round" />
              {shape.roads.map((d) => <path key={d} d={d} fill="none" stroke="#fff" strokeOpacity=".15" strokeWidth={2.4 / Math.sqrt(v.k)} />)}
            </>}
            {stops.order.length > 1 && <path d={`M${stops.order.map((s) => `${s.x} ${s.y}`).join("L")}`} fill="none" stroke="#fff" strokeWidth={2.5 / v.k} strokeDasharray={`${7 / v.k} ${6 / v.k}`} />}
          </g>
          {v.k <= 0.95 && LABEL.map(([k, x, y]) => <text key={k} x={x * v.k + v.x} y={y * v.k + v.y} textAnchor="middle" fill="#fff" fillOpacity=".55" fontSize="12" fontWeight="600">{COUNTY[k]}</text>)}
          {labels.map((r) => <text key={r.id} x={r.x * v.k + v.x} y={r.y * v.k + v.y + Math.min(60, 26 * v.k) + 12} textAnchor="middle" fill="#fff" fillOpacity=".72" fontSize="12" fontWeight="500" paintOrder="stroke" stroke="#0a0814" strokeWidth="3" strokeOpacity=".7">{r.name}</text>)}
        </svg>
        {cl.filter((c) => inView(c.x, c.y)).map((c) => { const one = c.pins.length === 1 ? c.pins[0].e : null; const sel = focus && c.pins.some((x) => x.e.id === focus); const col = color(c.pins[0].e); const seen = one && (p.visited[one.id] || p.found[one.id]); return (
          <button key={c.pins[0].e.id} type="button" onClick={() => tap(c)} aria-label={one ? (hiddenBySpoiler(one, p) ? "Spoiler" : title(one, lang)) : L(`${c.pins.length} locais em ${area(c.pins[0].e)}`, `${c.pins.length} places in ${area(c.pins[0].e)}`, `${c.pins.length} lugares en ${area(c.pins[0].e)}`)}
            className="absolute left-0 top-0 grid size-9 place-items-center" style={{ transform: `translate(${c.x * v.k + v.x - 18}px, ${c.y * v.k + v.y - 18}px)`, zIndex: sel ? 5 : 1 }}>
            <span className={cx("grid place-items-center rounded-full border-2 border-[#0a0814] font-bold text-black shadow-md", one ? "size-5" : "text-xs", sel && "ring-4 ring-white", seen && "opacity-45")} style={{ background: col, ...(one ? {} : { width: 22 + Math.min(14, c.pins.length), height: 22 + Math.min(14, c.pins.length) }) }}>{!one && c.pins.length}</span></button>); })}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 p-3">
        <div className="pointer-events-auto mx-auto max-w-2xl"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={L("Procurar no mapa", "Search the map", "Buscar en el mapa")} placeholder={L("Procurar no mapa", "Search the map", "Buscar en el mapa")} className="field glass rounded-full border-white/15 px-5" />
          <div className="no-bar mt-2 flex gap-2 overflow-x-auto">{([["", L("Tudo", "All", "Todo")], ["mine", L("Disponível agora", "Available now", "Disponible ahora")], ["new", L("Por visitar", "Not visited", "Por visitar")], ["fav", L("Favoritos", "Favorites", "Favoritos")], ["dest", L("Destinos", "Stops", "Destinos")]] as const).map(([k, t]) => <Chip key={k} on={only === k} onClick={() => setOnly(k)}>{t}</Chip>)}</div></div>
      </div>
      <div className="absolute bottom-10 right-3 z-10 flex flex-col gap-2">
        {([[Plus, L("Aproximar", "Zoom in", "Acercar"), () => zoom(1.6)], [Minus, L("Afastar", "Zoom out", "Alejar"), () => zoom(1 / 1.6)], [Navigation, L("Destinos", "Stops", "Destinos"), () => setPanel("route")], [List, L("Lista", "List", "Lista"), () => setPanel("list")], [Layers, L("Categorias", "Categories", "Categorías"), () => setPanel("layers")]] as const).map(([I, t, f]) => <button key={t} type="button" aria-label={t} onClick={f} className="glass relative grid size-12 place-items-center rounded-full border border-white/12"><I size={20} />{I === Navigation && stops.order.length > 0 && <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-sun text-xs font-bold text-black">{stops.order.length}</span>}</button>)}
      </div>
      <p className="pointer-events-none absolute bottom-2 left-3 right-16 text-xs text-white/75">{ix.data.mapImage ? ix.data.mapImage.credit : L("Esquema próprio. Pinos agrupados por bairro, posição aproximada.", "Own schematic. Pins grouped by neighborhood, approximate position.", "Esquema propio. Marcadores por barrio, posición aproximada.")}</p>
      {!all.length && <p className="glass absolute left-1/2 top-1/2 -translate-x-1/2 rounded-full px-5 py-3 text-sm font-medium">{L("Nada para mostrar aqui", "Nothing to show here", "Nada que mostrar aquí")}</p>}

      {panel === "layers" && <Sheet title={L("Categorias", "Categories", "Categorías")} onClose={() => setPanel(null)}><Row className="mb-3"><Chip onClick={() => setOn(GROUPS.map((g) => g.id))}>{L("Todas", "All", "Todas")}</Chip><Chip onClick={() => setOn([])}>{L("Nenhuma", "None", "Ninguna")}</Chip></Row>
        <ul>{GROUPS.map((g) => <li key={g.id}><label className="flex min-h-12 items-center gap-3 border-b border-white/8"><span className="size-4 rounded-full" style={{ background: g.c }} /><span className="flex-1">{T(g.t)}</span><span className="text-sm tabular-nums text-dim">{mapped.filter(g.f).length}</span><input type="checkbox" className="size-5 accent-pink-500" checked={on.includes(g.id)} onChange={(e) => setOn(e.target.checked ? [...on, g.id] : on.filter((x) => x !== g.id))} /></label></li>)}</ul></Sheet>}
      {panel === "list" && <Sheet title={`${shown.length} ${L("locais", "places", "lugares")}`} onClose={() => setPanel(null)} wide><div className="space-y-2">{shown.slice(0, 150).map((e) => <EntityRow key={e.id} e={e} extra={[area(e), cat(e.cat ?? e.type, lang)].filter(Boolean).join(" · ")} />)}</div></Sheet>}
      {pick && <Sheet title={`${pick.pins.length} ${L("locais", "places", "lugares")}`} onClose={() => setPick(null)} wide><div className="space-y-2">{pick.pins.map(({ e }) => <EntityRow key={e.id} e={e} extra={[area(e), cat(e.cat ?? e.type, lang)].filter(Boolean).join(" · ")} right={<button type="button" aria-label={L("Favorito", "Favorite", "Favorito")} aria-pressed={!!p.fav[e.id]} onClick={() => act.toggle("fav", e.id)} className="grid size-11 place-items-center"><Heart size={18} fill={p.fav[e.id] ? "#ff86bb" : "none"} /></button>} />)}</div></Sheet>}
      {panel === "route" && <Sheet title={L("Destinos", "Stops", "Destinos")} onClose={() => setPanel(null)}>{stops.order.length ? <><p className="mb-3 text-dim">{L("Ordem sugerida pelo bairro mais próximo. Cerca de", "Suggested order by nearest neighborhood. About", "Orden sugerido por barrio más cercano. Unos")} {stops.km.toFixed(1)} km {L("em linha reta; o jogo mostra o percurso real.", "in a straight line; the game shows the real route.", "en línea recta; el juego muestra la ruta real.")}</p>
        <ol className="space-y-2">{stops.order.map((s, i) => <li key={s.e.id} className="flex items-center gap-3 rounded-2xl bg-s2 pl-4 pr-1"><span className="font-bold tabular-nums text-pinkish">{i + 1}</span><button type="button" className="min-h-14 min-w-0 flex-1 text-left" onClick={() => open(s.e.id)}><span className="block truncate font-medium">{hiddenBySpoiler(s.e, p) ? "Spoiler" : title(s.e, lang)}</span><span className="text-sm text-dim">{area(s.e)}</span></button><button type="button" aria-label={L("Remover", "Remove", "Quitar")} onClick={() => act.toggle("dest", s.e.id)} className="grid size-11 place-items-center text-dim"><X size={17} /></button></li>)}</ol><Button className="mt-4" onClick={() => stops.order.forEach((s) => act.toggle("dest", s.e.id))}>{L("Limpar destinos", "Clear stops", "Borrar destinos")}</Button></> : <p className="text-dim">{L("Abre um local e toca em Destino para o juntares aqui.", "Open a place and tap Set stop to add it here.", "Abre un lugar y toca Destino para añadirlo aquí.")}</p>}</Sheet>}
    </div>
  );
}
