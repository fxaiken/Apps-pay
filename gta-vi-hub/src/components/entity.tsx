"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Camera, Car, Check, Clock, Copy, ExternalLink, Flag, Heart, Lock, MapPin, Navigation, Play, Star, Users } from "lucide-react";
import type { Entity } from "@/lib/types";
import { money, moneyRange, pick, title, translated } from "@/lib/text";
import { blockers, hiddenBySpoiler, missionState, vehicleChapter, type MissionState } from "@/lib/progress";
import { HOSTED } from "@/lib/platform";
import { closeEntity, useActions, useApp } from "./app-context";
import { put } from "./client-store";
import { Bar, Button, Card, cx, Sheet, StatusBadge, Tag } from "./ui";
import { cat, COUNTY, equip, startAt } from "./labels";

export function useArea() {
  const { ix } = useApp();
  return (e: Entity) => (e.region ? ix?.region.get(e.region)?.name : undefined) ?? (e.county ? COUNTY[e.county] : undefined);
}
export function useStateLabel() {
  const { L } = useApp();
  return (s: MissionState) => ({ blocked: L("Bloqueada", "Blocked", "Bloqueada"), available: L("Disponível", "Available", "Disponible"), progress: L("Em progresso", "In progress", "En progreso"), done: L("Concluída", "Completed", "Completada"), missed: L("Perdida", "Missed", "Perdida") })[s];
}
const TONE = { blocked: undefined, available: "blue", progress: "orange", done: "green", missed: undefined } as const;

export function EntityRow({ e, right, extra }: { e: Entity; right?: React.ReactNode; extra?: string }) {
  const { p, ix, lang, L, open } = useApp();
  const area = useArea(); const label = useStateLabel();
  if (!ix) return null;
  const hide = hiddenBySpoiler(e, p);
  const st = e.type === "mission" ? missionState(e, p, ix) : null;
  const cash = e.type !== "mission" && e.d.money && extra !== moneyRange(e.d.money, lang) ? moneyRange(e.d.money, lang) : "";
  const sub = hide ? L("Toca para ver mesmo assim", "Tap to reveal", "Toca para verlo") : (extra ?? [e.d.real, translated(e, lang) !== title(e, lang) ? translated(e, lang) : undefined, area(e)].filter(Boolean).join(" · "));
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-s1 pr-3 transition hover:bg-s2">
      <button type="button" onClick={() => open(e.id)} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-2xl px-4 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{hide ? L("Conteúdo com spoilers", "Contains spoilers", "Contiene spoilers") : title(e, lang)}</span>
          {(sub || (cash && !hide)) && <span className="block truncate text-sm text-dim">{cash && !hide && <span className="font-semibold text-emerald-300 sm:hidden">{cash}{sub && <span className="font-normal text-dim"> · </span>}</span>}{sub}</span>}
        </span>
        {st && <Tag tone={TONE[st]}>{label(st)}</Tag>}
        {cash && !hide && <span className="hidden shrink-0 text-sm font-semibold text-emerald-300 sm:block">{cash}</span>}
      </button>
      {right}
    </div>
  );
}

const Fact = ({ k, children }: { k: string; children: React.ReactNode }) => <div className="flex justify-between gap-4 border-b border-white/8 py-2.5 last:border-0"><dt className="shrink-0 text-dim">{k}</dt><dd className="text-right font-medium">{children}</dd></div>;
const H = ({ children }: { children: React.ReactNode }) => <h3 className="mb-1.5 mt-5 font-semibold">{children}</h3>;
export const StatBars = ({ e }: { e: Entity }) => {
  const { L } = useApp(); const s = e.d.stats; if (!s) return null;
  const rows: [string, number | undefined][] = [[L("Velocidade", "Speed", "Velocidad"), s.speed], [L("Aceleração", "Acceleration", "Aceleración"), s.accel], [L("Estrada", "On-road", "Carretera"), s.road], [L("Fora de estrada", "Off-road", "Fuera de carretera"), s.off], [L("Resistência", "Strength", "Resistencia"), s.strength]];
  return <div className="space-y-2.5">{rows.filter((r) => r[1] !== undefined).map(([k, v]) => <div key={k}><div className="mb-1 flex justify-between text-sm"><span className="text-dim">{k}</span><span className="font-semibold tabular-nums">{v}/10</span></div><Bar value={v! * 10} label={k} /></div>)}</div>;
};

function MissionTimer({ e }: { e: Entity }) {
  const { L, p, status } = useApp();
  const [now, setNow] = useState<number | null>(null);
  const [median, setMedian] = useState<number | null>(null);
  const start = p.times[`run-${e.id}`];
  useEffect(() => { if (!start) return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, [start]);
  useEffect(() => { if (HOSTED) return; let on = true; fetch(`/api/duration?m=${e.id}`).then((r) => r.json()).then((d: { median: number | null }) => { if (on) setMedian(d.median); }).catch(() => {}); return () => { on = false; }; }, [e.id]);
  const min = (ms: number) => `${Math.max(1, Math.round(ms / 60000))} min`;
  const stop = () => {
    const ms = Date.now() - start;
    put({ [`time/run-${e.id}`]: null, [`time/${e.id}`]: ms });
    if (!HOSTED && status.user && ms >= 60000) void fetch("/api/duration", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mission: e.id, ms }) }).catch(() => {});
  };
  const el = start ? Math.max(0, (now ?? start) - start) : 0;
  return (
    <Card className="mt-3 flex items-center justify-between gap-3 bg-s2">
      <div><p className="flex items-center gap-1.5 text-sm text-dim"><Clock size={15} />{L("Duração", "Length", "Duración")}</p>
        <p className="font-semibold tabular-nums">{start ? `${Math.floor(el / 60000)}:${String(Math.floor(el / 1000) % 60).padStart(2, "0")}` : p.times[e.id] ? `${L("O teu tempo", "Your time", "Tu tiempo")}: ${min(p.times[e.id])}` : L("Não confirmada", "Unconfirmed", "No confirmada")}</p>
        {median && <p className="text-sm text-dim">{L("Mediana da comunidade", "Community median", "Mediana de la comunidad")}: {min(median)}</p>}</div>
      <Button small onClick={() => (start ? stop() : put({ [`time/run-${e.id}`]: Date.now() }))}>{start ? L("Parar", "Stop", "Parar") : L("Cronometrar", "Start timer", "Cronometrar")}</Button>
    </Card>
  );
}

function Detail({ e }: { e: Entity }) {
  const { p, ix, lang, L, open, toast } = useApp();
  const act = useActions(); const area = useArea(); const label = useStateLabel();
  const [reveal, setReveal] = useState(false);
  if (!ix) return null;
  const name = (id: string) => ix.byId.get(id)?.name ?? id;
  const link = (id: string) => <button key={id} type="button" className="rounded-lg bg-s2 px-3 py-2 text-left font-medium text-pinkish hover:bg-s3" onClick={() => open(id)}>{name(id)}</button>;
  if (hiddenBySpoiler(e, p) && !reveal) return <div className="py-6 text-center"><Lock className="mx-auto mb-3 text-dim" /><p className="mb-4 text-dim">{L("O modo sem spoilers está ligado.", "No-spoiler mode is on.", "El modo sin spoilers está activado.")}</p><Button onClick={() => setReveal(true)}>{L("Ver mesmo assim", "Show anyway", "Mostrar igualmente")}</Button></div>;
  const d = e.d, st = e.type === "mission" ? missionState(e, p, ix) : null, bl = e.type === "mission" ? blockers(e, p, ix) : [];
  const objs = lang === "pt" ? (d.objsPt ?? d.objs) : d.objs;
  const ch = e.type === "vehicle" ? vehicleChapter(e) : e.ch;
  const unk = <span className="text-dim">{L("Não confirmado", "Unconfirmed", "No confirmado")}</span>;
  const tr = translated(e, lang);
  const variants = e.type === "vehicle" && e.cat !== "standout" ? (ix.byType.get("vehicle") ?? []).filter((v) => v.d.base === e.id) : [];
  const equipList = Array.isArray(d.equip) ? d.equip : [];
  const vfacts: [string, string | undefined][] = e.type !== "vehicle" ? [] : [
    [L("Localizador", "Tracker", "Rastreador"), d.tracker === "none" ? L("Sem localizador", "None", "Sin rastreador") : d.trackerSpot ? L("Sem localizador neste local", "None at this spot", "Sin rastreador en este lugar") : undefined],
    [L("Preço de registo", "Registration price", "Precio de registro"), d.register === 0 ? L("Grátis", "Free", "Gratis") : d.register ? money(d.register) : undefined],
    [L("Valor de venda", "Sale value", "Valor de venta"), typeof d.sell === "number" ? money(d.sell) : d.randy ? `${money(d.randy)} (Randy)` : d.moses_pay ? `${money(d.moses_pay)} (Moses)` : undefined],
    [L("Bagageira", "Trunk", "Maletero"), d.storage ? `${d.storage} ${L("sacos", "bags", "bolsas")}` : undefined],
    [L("Passageiros", "Seats", "Plazas"), d.seats ? String(d.seats) : undefined],
    [L("Reaparece", "Respawns", "Reaparece"), d.respawn ? L("Sim, ao recarregar o jogo", "Yes, after reloading", "Sí, al recargar la partida") : undefined],
    [L("Travagem", "Braking", "Frenado"), undefined], [L("Horário de aparecimento", "Spawn times", "Horario de aparición"), undefined],
  ];
  return (
    <div>
      <div className="flex flex-wrap gap-1.5"><StatusBadge e={e} />{e.cat && <Tag>{cat(e.cat, lang)}</Tag>}{d.kind && e.type === "mission" && <Tag>{cat(d.kind, lang)}</Tag>}{st && <Tag tone={TONE[st]}>{label(st)}</Tag>}{d.missable && <Tag tone="orange">{L("Pode perder-se", "Missable", "Se puede perder")}</Tag>}{d.ultimate && <Tag tone="violet">Ultimate Edition</Tag>}{d.gtaplus && <Tag tone="violet">GTA+</Tag>}</div>
      {tr && tr !== title(e, lang) && <p className="mt-2 text-dim">{tr} <span className="text-sm">({L("tradução livre", "free translation", "traducción libre")})</span></p>}
      {e.img?.length ? <div className="no-bar mt-3 flex gap-2 overflow-x-auto">{e.img.map((n) => <img key={n} src={`/api/upload/${n}`} alt={e.name} className="h-48 rounded-2xl object-cover" />)}</div>
        : ["vehicle", "place", "character", "operation"].includes(e.type) && <p className="mt-3 flex items-center gap-2 rounded-xl bg-s2 px-3 py-2.5 text-sm text-dim"><Camera size={16} />{L("Sem imagem com licença. Vê as fotos na fonte, em baixo.", "No licensed image. See photos at the source below.", "Sin imagen con licencia. Mira las fotos en la fuente, abajo.")}</p>}
      {e.note && <p className="mt-3 leading-relaxed">{pick(e.note, lang)}</p>}
      {d.pnr && <p className="mt-3 rounded-xl bg-orange-500/12 px-3.5 py-3 text-orange-200">{pick(d.pnr, lang)}</p>}
      {d.conflict && <p className="mt-3 rounded-xl bg-violet-500/12 px-3.5 py-3 text-violet-200">{pick(d.conflict, lang)}</p>}
      {d.code && <button type="button" onClick={() => navigator.clipboard?.writeText(d.code!).then(() => toast(L("Código copiado", "Code copied", "Código copiado")), () => {})} className="mt-3 flex w-full items-center justify-between rounded-2xl bg-s2 px-4 py-3 text-left hover:bg-s3"><span><span className="block text-sm text-dim">{L("Código", "Code", "Código")}</span><span className="text-2xl font-bold tabular-nums tracking-[.12em]">{d.code}</span></span><Copy size={19} className="text-dim" /></button>}

      <dl className="mt-3">
        {d.real && <Fact k={L("Inspirado em", "Inspired by", "Inspirado en")}>{d.real}</Fact>}
        {e.type !== "guide" && e.type !== "activity" && e.type !== "trophy" && e.type !== "checklist" && <Fact k={L("Zona", "Area", "Zona")}>{area(e) ?? unk}</Fact>}
        {e.type === "mission" && d.start && <Fact k={L("Começa em", "Starts at", "Empieza en")}>{startAt(d.start, lang)}</Fact>}
        {!["guide", "trophy", "checklist"].includes(e.type) && <Fact k={L("Capítulo", "Chapter", "Capítulo")}>{ch ? (e.type === "mission" ? ch : `${ch}+`) : unk}</Fact>}
        {d.who && <Fact k={L("Personagem", "Character", "Personaje")}>{d.who === "both" ? (d.solo ? L("Jason ou Lucia, a solo", "Jason or Lucia, solo", "Jason o Lucia, en solitario") : "Jason + Lucia") : d.who === "jason" ? "Jason" : "Lucia"}</Fact>}
        {d.giver && <Fact k={L("Dada por", "Given by", "La da")}>{d.giver}</Fact>}
        {d.gang && ix.byId.has(d.gang) ? <Fact k={L("Operação", "Operation", "Operación")}>{link(d.gang)}</Fact> : d.gang && <Fact k={L("Gangue", "Gang", "Banda")}>{d.gang}</Fact>}
        {["mission", "operation", "activity"].includes(e.type) && !(e.type === "activity" && !d.earn) && <Fact k={L("Recompensa", "Reward", "Recompensa")}>{d.money ? <span className="text-emerald-300">{moneyRange(d.money, lang)}</span> : d.reward ? null : d.noReward ? L("Nenhuma", "None", "Ninguna") : unk}{d.reward && <span className="block">{pick(d.reward, lang)}</span>}</Fact>}
        {d.cost && <Fact k={L("Custo", "Cost", "Coste")}>{money(d.cost)}</Fact>}
        {d.minMoney && <Fact k={L("Precisas de", "You need", "Necesitas")}>{money(d.minMoney)}</Fact>}
        {e.cat === "garage" && <><Fact k={L("Preço", "Price", "Precio")}>{d.price ? money(d.price) : L("Grátis (recompensa)", "Free (reward)", "Gratis (recompensa)")}</Fact><Fact k={L("Lugares", "Slots", "Plazas")}>{d.slots ?? unk}</Fact></>}
        {e.cat === "gym" && <Fact k={L("Preço", "Price", "Precio")}>{d.price ? money(d.price) : L("Grátis", "Free", "Gratis")}</Fact>}
        {d.feature && <Fact k={L("Tipo", "Type", "Tipo")}>{d.feature}</Fact>}
        {vfacts.filter((f) => f[1]).map(([k, v]) => <Fact key={k} k={k}>{v}</Fact>)}
        {vfacts.some((f) => !f[1]) && <div className="py-2.5 text-sm text-dim">{L("Não confirmado", "Unconfirmed", "No confirmado")}: {vfacts.filter((f) => !f[1]).map((f) => f[0].toLowerCase()).join(", ")}.</div>}
        {d.pays && (["narcotics", "jewelry", "bills"] as const).map((k) => <Fact key={k} k={{ narcotics: L("Narcóticos", "Narcotics", "Narcóticos"), jewelry: L("Joias", "Jewelry", "Joyas"), bills: L("Notas marcadas", "Marked bills", "Billetes marcados") }[k]}>{[L("Muito baixo", "Very low", "Muy bajo"), L("Baixo", "Low", "Bajo"), L("Médio", "Medium", "Medio"), L("Alto", "High", "Alto")][d.pays![k] - 1]}</Fact>)}
        {e.type === "trophy" && <><Fact k={L("Condição", "Condition", "Condición")}>{lang === "pt" ? (d.condPt ?? d.cond) : d.cond}</Fact>{d.g && <Fact k="Xbox">{d.g} G</Fact>}</>}
        {d.unlocks && <Fact k={L("Desbloqueia", "Unlocks", "Desbloquea")}>{d.unlocks.map((u, i) => <span key={i} className="block">{pick(u, lang)}</span>)}</Fact>}
      </dl>

      {(d.req || bl.length > 0 || (d.after && ix.byId.has(d.after))) && <><H>{L("Requisitos", "Requirements", "Requisitos")}</H>{d.req && <p className="mb-2">{pick(d.req, lang)}</p>}<div className="flex flex-wrap gap-2">{(bl.length ? bl : d.after ? [d.after] : []).map(link)}</div></>}
      {equipList.length > 0 && <><H>{L("Equipamento recomendado", "Recommended gear", "Equipo recomendado")}</H><div className="flex flex-wrap gap-1.5">{equipList.map((x) => <Tag key={x}>{equip(x, lang)}</Tag>)}</div></>}
      {d.access && <><H>{L("Acesso", "Access", "Acceso")}</H><div className="flex flex-wrap gap-1.5">{d.access.map((x) => <Tag key={x}>{equip(x, lang)}</Tag>)}</div></>}
      {objs && <><H>{L("Passo a passo", "Step by step", "Paso a paso")}</H>{lang === "es" && <p className="mb-2 text-sm text-dim">Objetivos en inglés, como en la fuente.</p>}
        <ul>{objs.map((o, i) => { const k = `${e.id}.${i}`; return <li key={i}><label className="flex min-h-11 cursor-pointer items-center gap-3 py-1"><input type="checkbox" checked={!!p.checks[k]} onChange={() => put({ [`check/${k}`]: p.checks[k] ? null : true })} className="size-5 shrink-0 accent-pink-500" /><span className={cx(p.checks[k] && "text-dim line-through")}>{o}</span></label></li>; })}</ul></>}
      {d.choices && <><H>{L("Escolhas e consequências", "Choices and consequences", "Decisiones y consecuencias")}</H><ul className="list-disc space-y-1 pl-5">{d.choices.map((c, i) => <li key={i}>{pick(c, lang)}</li>)}</ul></>}
      {d.stats && <><H>{L("Desempenho", "Performance", "Rendimiento")}</H><StatBars e={e} /></>}
      {d.base && <><H>{L("Modelo base", "Base model", "Modelo base")}</H>{link(d.base)}</>}
      {variants.length > 0 && <><H>{L("Versões únicas", "Unique versions", "Versiones únicas")}</H><div className="flex flex-wrap gap-2">{variants.map((v) => link(v.id))}</div></>}
      {[d.character, d.place, d.mission].filter((x): x is string => !!x && ix.byId.has(x)).length > 0 && <><H>{L("Relacionado", "Related", "Relacionado")}</H><div className="flex flex-wrap gap-2">{[d.character, d.place, d.mission].filter((x): x is string => !!x && ix.byId.has(x)).map(link)}</div></>}
      {e.type === "mission" && <><MissionTimer e={e} /><a className="mt-3 flex min-h-12 items-center gap-3 rounded-2xl bg-s2 px-4 font-medium hover:bg-s3" target="_blank" rel="noreferrer" href={d.yt?.[0] ? `https://www.youtube.com/watch?v=${d.yt[0]}` : `https://www.youtube.com/results?search_query=${encodeURIComponent(`GTA 6 ${e.name} mission walkthrough`)}`}><Play size={18} />{d.yt?.[0] ? L("Ver gameplay no YouTube", "Watch gameplay on YouTube", "Ver gameplay en YouTube") : L("Procurar gameplay no YouTube", "Search gameplay on YouTube", "Buscar gameplay en YouTube")}</a></>}

      <div className="mt-5 grid grid-cols-2 gap-2">
        {st && (st === "done" && p.missions[e.id] ? <Button className="col-span-2" onClick={() => act.setMission(e, null)}>{L("Desfazer conclusão", "Undo completion", "Deshacer")}</Button> : <>
          <Button v="primary" className={st === "progress" || st === "done" ? "col-span-2" : ""} onClick={() => act.setMission(e, "done")}><Check size={18} />{L("Concluída", "Completed", "Completada")}</Button>
          {st !== "progress" && st !== "done" && <Button onClick={() => act.setMission(e, "progress")}>{L("Começar", "Start", "Empezar")}</Button>}</>)}
        {["operation", "secret", "trophy"].includes(e.type) && <Button v={p.found[e.id] ? "soft" : "primary"} className="col-span-2" onClick={() => act.complete(e, !p.found[e.id])}><Check size={18} />{p.found[e.id] ? L("Desfazer", "Undo", "Deshacer") : e.type === "trophy" ? L("Obtido", "Earned", "Conseguido") : e.type === "secret" ? L("Descoberto", "Found", "Descubierto") : L("Concluída", "Completed", "Completada")}</Button>}
        {e.type === "vehicle" && <><Button v="primary" onClick={() => act.addCar(e)}><Car size={18} />{L("Já tenho", "I have it", "Lo tengo")}</Button><Button onClick={() => act.toggle("wish", e.id)}><Star size={18} fill={p.wish[e.id] ? "currentColor" : "none"} />{L("Desejado", "Wishlist", "Deseado")}</Button></>}
        {e.type === "item" && <Button v={p.items[e.id] ? "soft" : "primary"} className="col-span-2" onClick={() => put({ [`item/${e.id}`]: p.items[e.id] ? null : 1 })}>{p.items[e.id] ? L("Tirar do inventário", "Remove from inventory", "Quitar del inventario") : L("Tenho no inventário", "I have it", "Lo tengo")}</Button>}
        {e.cat === "garage" && <Button v={p.garages[e.id] ? "soft" : "primary"} className="col-span-2" onClick={() => put({ [`garage/${e.id}`]: p.garages[e.id] ? null : true })}>{p.garages[e.id] ? L("Já não tenho", "I don't own it", "Ya no la tengo") : L("Já é minha", "I own it", "Ya es mío")}</Button>}
        <Button onClick={() => act.toggle("fav", e.id)} aria-pressed={!!p.fav[e.id]}><Heart size={18} fill={p.fav[e.id] ? "currentColor" : "none"} />{L("Favorito", "Favorite", "Favorito")}</Button>
        {(e.region || e.xy) && <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-s3 px-5 text-[0.95rem] font-semibold hover:bg-s4" href={`/map?focus=${e.id}`}><MapPin size={18} />{L("Ver no mapa", "Show on map", "Ver en el mapa")}</Link>}
        {e.type === "place" || e.region ? <><Button onClick={() => act.toggle("visited", e.id)} aria-pressed={!!p.visited[e.id]}><Check size={18} />{p.visited[e.id] ? L("Visitado", "Visited", "Visitado") : L("Marcar visitado", "Mark visited", "Marcar visitado")}</Button><Button onClick={() => act.toggle("dest", e.id)} aria-pressed={!!p.dest[e.id]}><Navigation size={18} fill={p.dest[e.id] ? "currentColor" : "none"} />{p.dest[e.id] ? L("Tirar destino", "Remove stop", "Quitar destino") : L("Destino", "Set stop", "Destino")}</Button></> : null}
      </div>
      {d.link && <Link href={d.link} className="mt-3 flex min-h-12 items-center justify-between rounded-2xl bg-s2 px-4 font-medium text-pinkish hover:bg-s3">{L("Abrir secção", "Open section", "Abrir sección")}<ExternalLink size={17} /></Link>}

      <H>{L("Fontes", "Sources", "Fuentes")}</H>
      <ul className="space-y-1.5">{e.src.map((i) => ix.data.sources[i]).map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-s2 px-3.5 py-2 hover:bg-s3"><span className="min-w-0"><span className="font-medium">{s.publisher}</span><span className="block truncate text-sm text-dim">{s.title}</span></span><ExternalLink size={16} className="shrink-0 text-dim" /></a></li>)}</ul>
      <p className="mt-2.5 text-sm text-dim">{L("Verificado em", "Checked on", "Verificado el")} {e.checked ?? ix.data.sources[e.src[0]]?.checked} · {L("versão", "version", "versión")} {ix.data.gameVersion}</p>
      {!HOSTED && <><Link href={`/community?new=correction&entity=${e.id}`} className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-pinkish"><Flag size={15} />{L("Sugerir correção", "Suggest a correction", "Sugerir corrección")}</Link>
      <Link href={`/community?entity=${e.id}`} className="ml-5 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-pinkish"><Users size={15} />{L("Publicações", "Posts", "Publicaciones")}</Link></>}
    </div>
  );
}

function Host() {
  const id = useSearchParams().get("e"); const path = usePathname();
  const { ix, p, lang, L } = useApp();
  const e = id ? ix?.byId.get(id) : undefined;
  if (!e) return null;
  return <Sheet key={path} title={hiddenBySpoiler(e, p) ? L("Spoiler", "Spoiler", "Spoiler") : title(e, lang)} onClose={closeEntity} wide><Detail key={e.id} e={e} /></Sheet>;
}
export const EntityHost = () => <Suspense><Host /></Suspense>;
