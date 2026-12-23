"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { checklistValue, completion } from "@/lib/progress";
import { title } from "@/lib/text";
import { useApp } from "@/components/app-context";
import { put } from "@/components/client-store";
import { EntityRow, useArea } from "@/components/entity";
import { cat, COUNTY } from "@/components/labels";
import { Bar, Chip, Empty, Page, Row, Section, Select, Tag } from "@/components/ui";

type Tab = "secrets" | "full" | "trophies";
function Secrets() {
  const { L, p, ix, lang, open } = useApp(); const area = useArea(); const sp = useSearchParams();
  const [tab, setTab] = useState<Tab>(sp.get("tab") === "full" ? "full" : "secrets"); const [c, setC] = useState(""); const [county, setCounty] = useState(""); const [ch, setCh] = useState(""); const [st, setSt] = useState(""); const [rare, setRare] = useState("");
  if (!ix) return null;
  const all = ix.byType.get("secret") ?? []; const cats = [...new Set(all.map((e) => e.cat!))];
  const list = all.filter((e) => (!c || e.cat === c) && (!county || e.county === county) && (!ch || String(e.ch ?? "x") === ch) && (!st || !!p.found[e.id] === (st === "found")));
  const tro = (ix.byType.get("trophy") ?? []).filter((e) => (!rare || e.cat === rare) && (!st || !!p.found[e.id] === (st === "found")));
  const full = completion(p, ix); const rows = ix.byType.get("checklist") ?? [];
  const state: [string, string][] = [["", L("Todos", "All", "Todos")], ["new", L("Por descobrir", "Not found", "Por descubrir")], ["found", L("Descobertos", "Found", "Descubiertos")]];
  return (
    <Page title={L("Segredos e 100%", "Secrets and 100%", "Secretos y 100%")}>
      <Row className="mb-5"><Chip on={tab === "secrets"} onClick={() => setTab("secrets")}>{L("Segredos", "Secrets", "Secretos")}</Chip><Chip on={tab === "full"} onClick={() => setTab("full")}>100%</Chip><Chip on={tab === "trophies"} onClick={() => setTab("trophies")}>{L("Troféus", "Trophies", "Trofeos")}</Chip></Row>
      {tab === "secrets" && <><Row><Chip on={!c} onClick={() => setC("")}>{L("Tudo", "All", "Todo")}</Chip>{cats.map((k) => <Chip key={k} on={c === k} onClick={() => setC(k)}>{cat(k, lang)}</Chip>)}</Row>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3"><Select label={L("Região", "Region", "Región")} value={county} onChange={(e) => setCounty(e.target.value)} options={[["", L("Todas", "All", "Todas")], ...Object.entries(COUNTY)]} /><Select label={L("Capítulo", "Chapter", "Capítulo")} value={ch} onChange={(e) => setCh(e.target.value)} options={[["", L("Todos", "All", "Todos")], ...["1", "2", "3", "4", "5"].map((x) => [x, x] as [string, string]), ["x", L("Não confirmado", "Unconfirmed", "No confirmado")]]} /><Select label={L("Estado", "Status", "Estado")} value={st} onChange={(e) => setSt(e.target.value)} options={state} /></div>
        <p className="mb-2 mt-5 text-sm text-dim">{all.filter((e) => p.found[e.id]).length}/{all.length} {L("descobertos", "found", "descubiertos")}</p><div className="grid gap-2 lg:grid-cols-2">{list.map((e) => <EntityRow key={e.id} e={e} extra={[cat(e.cat, lang), area(e)].filter(Boolean).join(" · ")} right={p.found[e.id] && <Tag tone="green">{L("Descoberto", "Found", "Descubierto")}</Tag>} />)}</div>{!list.length && <Empty>{L("Nenhum segredo confirmado com estes filtros.", "No confirmed secrets match.", "Ningún secreto confirmado con estos filtros.")}</Empty>}</>}
      {tab === "full" && <><div className="rounded-2xl bg-s1 p-5"><p className="text-5xl font-bold tabular-nums tracking-tight">{full.pct}%</p><div className="mt-3"><Bar value={full.pct} label="100%" /></div><p className="mt-3 text-sm text-dim">{L("Medida da app: cada linha pesa o mesmo. O jogo pode usar outro peso.", "App measure: every line weighs the same. The game may weigh them differently.", "Medida de la app: cada línea pesa igual. El juego puede usar otro peso.")}</p></div>
        {[...new Set(rows.map((r) => r.cat!))].map((k) => <Section key={k} title={cat(k, lang)}><ul className="space-y-2">{rows.filter((r) => r.cat === k).map((r) => { const t = r.d.target ?? 1, v = checklistValue(r, p, ix); return <li key={r.id} className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-2xl bg-s1 px-4 py-3"><button type="button" className="min-w-0 text-left" onClick={() => open(r.id)}><span className="block truncate font-medium">{lang === "en" ? r.name : (r.tr?.[lang] ?? r.name)}</span><span className="mt-2 block"><Bar value={(v / t) * 100} label={title(r, lang)} /></span></button>{r.id === "check-story" ? <span className="tabular-nums text-dim">{Math.floor(v * 100)}%</span> : t === 1 ? <input type="checkbox" aria-label={r.name} className="size-6 accent-pink-500" checked={v >= 1} onChange={() => put({ [`count/${r.id}`]: v >= 1 ? null : 1 })} /> : <span className="flex items-center gap-1.5"><input type="number" min={0} max={t} inputMode="numeric" aria-label={`${r.name}, ${t}`} value={Math.round(v)} onChange={(e) => put({ [`count/${r.id}`]: Math.max(0, Math.min(t, Number(e.target.value))) })} className="field w-18 text-right tabular-nums" /><span className="text-dim">/{t}</span></span>}</li>; })}</ul></Section>)}</>}
      {tab === "trophies" && <><Row><Chip on={!rare} onClick={() => setRare("")}>{L("Todos", "All", "Todos")}</Chip>{["platinum", "gold", "silver", "bronze"].map((k) => <Chip key={k} on={rare === k} onClick={() => setRare(k)}>{cat(k, lang)}</Chip>)}</Row><p className="mb-2 mt-5 text-sm text-dim">{(ix.byType.get("trophy") ?? []).filter((e) => p.found[e.id]).length}/{ix.byType.get("trophy")?.length} {L("obtidos", "earned", "conseguidos")}</p><div className="grid gap-2 lg:grid-cols-2">{tro.map((e) => <EntityRow key={e.id} e={e} extra={lang === "pt" ? (e.d.condPt ?? e.d.cond) : e.d.cond} right={<input type="checkbox" aria-label={e.name} className="size-6 accent-pink-500" checked={!!p.found[e.id]} onChange={() => put({ [`found/${e.id}`]: p.found[e.id] ? null : true })} />} />)}</div></>}
    </Page>
  );
}
export default function SecretsPage() { return <Suspense><Secrets /></Suspense>; }
