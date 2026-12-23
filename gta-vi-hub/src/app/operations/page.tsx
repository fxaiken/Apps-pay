"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import type { CustomOp, Json } from "@/lib/store";
import { money, moneyRange } from "@/lib/text";
import { available } from "@/lib/progress";
import { useApp } from "@/components/app-context";
import { put, uid } from "@/components/client-store";
import { EntityRow, useArea } from "@/components/entity";
import { cat, equip } from "@/components/labels";
import { Area, Button, Card, Chip, Empty, Input, Page, Row, Section, Sheet, Tag } from "@/components/ui";

const CATS = ["pawn", "jewelry", "bank", "payday", "vault", "atm", "lab", "gang", "safe"];
function Editor({ op, onClose }: { op: CustomOp; onClose: () => void }) {
  const { L, ix, lang } = useApp(); const area = useArea();
  const [o, setO] = useState(op); const [q, setQ] = useState("");
  const all = (ix?.byType.get("operation") ?? []).filter((e) => o.targets.includes(e.id) || e.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(o.targets.includes(b.id)) - Number(o.targets.includes(a.id)));
  return <Sheet title={L("Operação personalizada", "Custom operation", "Operación personalizada")} onClose={onClose} wide>
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); put({ [`customop/${o.id}`]: o as unknown as Json }); onClose(); }}>
      <Input label={L("Nome", "Name", "Nombre")} required maxLength={60} value={o.name} onChange={(e) => setO({ ...o, name: e.target.value })} />
      <Area label={L("Objetivos, um por linha", "Objectives, one per line", "Objetivos, uno por línea")} maxLength={1000} value={o.objectives} onChange={(e) => setO({ ...o, objectives: e.target.value })} />
      <Input label={L("Procurar alvos no jogo", "Find in-game targets", "Buscar objetivos en el juego")} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="max-h-60 overflow-y-auto rounded-2xl bg-s2">{all.slice(0, 60).map((e) => <li key={e.id}><label className="flex min-h-12 items-center gap-3 px-4"><input type="checkbox" className="size-5 accent-pink-500" checked={o.targets.includes(e.id)} onChange={(x) => setO({ ...o, targets: x.target.checked ? [...o.targets, e.id] : o.targets.filter((t) => t !== e.id) })} /><span className="flex-1 truncate">{e.name}<span className="text-sm text-dim"> · {area(e) ?? cat(e.cat, lang)}</span></span><span className="text-sm text-emerald-300">{moneyRange(e.d.money, lang)}</span></label></li>)}</ul>
      <Button v="primary" type="submit" disabled={!o.name.trim()}>{L("Guardar operação", "Save operation", "Guardar operación")}</Button>
    </form></Sheet>;
}
function Ops() {
  const { L, p, ix, lang, open } = useApp(); const sp = useSearchParams();
  const init = sp.get("cat"); const [c, setC] = useState(init && CATS.includes(init) ? init : ""); const [av, setAv] = useState(false); const [todo, setTodo] = useState(false); const [sort, setSort] = useState("order");
  const [cmp, setCmp] = useState<string[]>([]); const [edit, setEdit] = useState<CustomOp | null>(null);
  if (!ix) return null;
  let list = (ix.byType.get("operation") ?? []).filter((e) => (!c || e.cat === c) && (!av || available(e, p, ix) === "yes") && (!todo || !p.found[e.id]));
  if (sort === "reward") list = [...list].sort((a, b) => (b.d.money?.[1] ?? 0) - (a.d.money?.[1] ?? 0));
  const cmpE = cmp.map((id) => ix.byId.get(id)!).filter(Boolean);
  return (
    <Page title={L("Operações e assaltos", "Operations and robberies", "Operaciones y golpes")} sub={L("Só mecânicas do jogo: locais, requisitos, equipamento e recompensas documentadas.", "Game mechanics only: locations, requirements, gear and documented rewards.", "Solo mecánicas del juego: lugares, requisitos, equipo y recompensas documentadas.")}
      action={<Button onClick={() => setEdit({ id: uid(), name: "", targets: [], objectives: "", done: [] })}><Plus size={18} />{L("Criar operação", "Create operation", "Crear operación")}</Button>}>
      {p.customOps.length > 0 && <Section title={L("As minhas operações", "My operations", "Mis operaciones")} className="mt-0 mb-7"><div className="grid gap-3 lg:grid-cols-2">{p.customOps.map((o) => {
        const ts = o.targets.map((t) => ix.byId.get(t)).filter((x) => !!x); const lo = ts.reduce((s, t) => s + (t.d.money?.[0] ?? 0), 0), hi = ts.reduce((s, t) => s + (t.d.money?.[1] ?? t.d.money?.[0] ?? 0), 0);
        const eq = [...new Set(ts.flatMap((t) => (Array.isArray(t.d.equip) ? t.d.equip : [])))]; const steps = [...eq.map((x) => ({ k: `eq-${x}`, t: `${L("Levar", "Bring", "Llevar")}: ${equip(x, lang)}` })), ...ts.map((t) => ({ k: t.id, t: t.name })), ...o.objectives.split("\n").filter((x) => x.trim()).map((t, i) => ({ k: `o-${i}-${t.length}`, t }))];
        const set = (n: Partial<CustomOp>) => put({ [`customop/${o.id}`]: { ...o, ...n } as unknown as Json });
        return <Card key={o.id}><div className="flex items-start justify-between gap-2"><div><h3 className="font-semibold">{o.name}</h3>{hi > 0 && <p className="text-sm text-emerald-300">{moneyRange([lo, hi], lang)}</p>}</div><button type="button" aria-label={`${L("Apagar", "Delete", "Eliminar")} ${o.name}`} onClick={() => put({ [`customop/${o.id}`]: null })} className="grid size-11 place-items-center text-dim hover:text-white"><Trash2 size={17} /></button></div>
          <ul>{steps.map((s) => <li key={s.k}><label className="flex min-h-10 items-center gap-3"><input type="checkbox" className="size-5 accent-pink-500" checked={o.done.includes(s.k)} onChange={(e) => set({ done: e.target.checked ? [...o.done, s.k] : o.done.filter((d) => d !== s.k) })} /><span className={o.done.includes(s.k) ? "text-dim line-through" : ""}>{s.t}</span></label></li>)}</ul>
          <div className="mt-2 flex gap-2"><Button small onClick={() => setEdit(o)}>{L("Editar", "Edit", "Editar")}</Button><Button small v="ghost" onClick={() => set({ done: [] })}>{L("Reiniciar lista", "Reset checklist", "Reiniciar lista")}</Button></div></Card>; })}</div></Section>}
      <Row><Chip on={!c} onClick={() => setC("")}>{L("Todas", "All", "Todas")}</Chip>{CATS.map((k) => <Chip key={k} on={c === k} onClick={() => setC(k)}>{cat(k, lang)}</Chip>)}</Row>
      <Row className="mt-2"><Chip on={av} onClick={() => setAv(!av)}>{L("Disponíveis para mim", "Available to me", "Disponibles para mí")}</Chip><Chip on={todo} onClick={() => setTodo(!todo)}>{L("Por fazer", "Not done", "Por hacer")}</Chip><Chip on={sort === "reward"} onClick={() => setSort(sort === "reward" ? "order" : "reward")}>{L("Maior recompensa", "Highest reward", "Mayor recompensa")}</Chip></Row>
      {cmpE.length > 0 && <Card className="mt-4"><div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">{L("Comparar recompensas", "Compare rewards", "Comparar recompensas")}</h2><Button small v="ghost" onClick={() => setCmp([])}>{L("Limpar", "Clear", "Limpiar")}</Button></div>
        <div className="overflow-x-auto"><table className="w-full min-w-96 text-sm"><thead className="text-left text-dim"><tr><th className="py-1.5 font-medium">{L("Local", "Place", "Lugar")}</th><th className="font-medium">{L("Mínimo", "Minimum", "Mínimo")}</th><th className="font-medium">{L("Máximo", "Maximum", "Máximo")}</th><th className="font-medium">{L("Capítulo", "Chapter", "Capítulo")}</th></tr></thead><tbody>{cmpE.map((e) => <tr key={e.id} className="border-t border-white/8"><td className="py-2 pr-3"><button type="button" onClick={() => open(e.id)} className="text-left font-medium text-pinkish">{e.name}</button></td><td className="tabular-nums">{e.d.money ? money(e.d.money[0]) : "—"}</td><td className="tabular-nums">{e.d.money?.[1] ? money(e.d.money[1]) : "—"}</td><td>{e.ch ?? "—"}</td></tr>)}</tbody></table></div></Card>}
      <p className="mb-2 mt-5 text-sm text-dim">{list.length} {L("resultados", "results", "resultados")}</p>
      <div className="grid gap-2 lg:grid-cols-2">{list.map((e) => <EntityRow key={e.id} e={e} right={<>{p.found[e.id] && <Tag tone="green">{L("Feita", "Done", "Hecha")}</Tag>}<button type="button" aria-pressed={cmp.includes(e.id)} onClick={() => setCmp(cmp.includes(e.id) ? cmp.filter((x) => x !== e.id) : [...cmp, e.id].slice(-6))} className={`min-h-11 rounded-full px-2 text-sm font-medium ${cmp.includes(e.id) ? "text-pinkish" : "text-dim hover:text-white"}`}>{L("Comparar", "Compare", "Comparar")}</button></>} />)}</div>
      {!list.length && <Empty>{L("Nada com estes filtros no teu capítulo.", "Nothing matches these filters in your chapter.", "Nada con estos filtros en tu capítulo.")}</Empty>}
      {edit && <Editor op={edit} onClose={() => setEdit(null)} />}
    </Page>
  );
}
export default function OperationsPage() { return <Suspense><Ops /></Suspense>; }
