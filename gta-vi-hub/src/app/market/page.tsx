"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { Loot } from "@/lib/store";
import { lootTotal } from "@/lib/finance";
import { available, hiddenBySpoiler } from "@/lib/progress";
import { search } from "@/lib/search";
import { money, pick } from "@/lib/text";
import { useActions, useApp } from "@/components/app-context";
import { put, uid } from "@/components/client-store";
import { EntityRow, useArea } from "@/components/entity";
import { cat } from "@/components/labels";
import { Button, Card, Chip, Empty, Input, Page, Row, Section, Select, Tag } from "@/components/ui";

const KINDS = ["jewelry", "narcotics", "bills", "other"] as const;
export default function Market() {
  const { L, p, ix, lang, open } = useApp(); const act = useActions(); const area = useArea();
  const [tab, setTab] = useState<"sell" | "items" | "people">("sell"); const [f, setF] = useState<{ label: string; kind: Loot["kind"]; value: string }>({ label: "", kind: "jewelry", value: "" });
  const [c, setC] = useState(""); const [q, setQ] = useState(""); const [own, setOwn] = useState(false);
  if (!ix) return null;
  const K = { jewelry: L("Joias e relógios", "Jewelry and watches", "Joyas y relojes"), narcotics: L("Narcóticos", "Narcotics", "Narcóticos"), bills: L("Notas marcadas", "Marked bills", "Billetes marcados"), other: L("Outra", "Other", "Otra") };
  const LV = ["", L("Muito baixo", "Very low", "Muy bajo"), L("Baixo", "Low", "Bajo"), L("Médio", "Medium", "Medio"), L("Alto", "High", "Alto")];
  const fences = (ix.byType.get("place") ?? []).filter((e) => e.cat === "fence" && e.d.pays);
  const best = (k: Loot["kind"]) => (k === "other" ? undefined : fences.filter((x) => available(x, p, ix) !== "no" && !(x.id === "fence-donnies-lockup" && p.missions.swamped === "done")).sort((a, b) => b.d.pays![k] - a.d.pays![k])[0]);
  let items = q ? search(ix, q, { types: ["item"], limit: 200 }).map((h) => h.e) : (ix.byType.get("item") ?? []);
  if (c) items = items.filter((e) => e.cat === c); if (own) items = items.filter((e) => p.items[e.id]);
  return (
    <Page title={L("Inventário e venda", "Inventory and market", "Inventario y venta")}>
      <Row className="mb-5"><Chip on={tab === "sell"} onClick={() => setTab("sell")}>{L("Mercadoria e venda", "Loot and selling", "Botín y venta")}</Chip><Chip on={tab === "items"} onClick={() => setTab("items")}>{L("Objetos", "Items", "Objetos")}</Chip><Chip on={tab === "people"} onClick={() => setTab("people")}>{L("Contactos", "Contacts", "Contactos")}</Chip></Row>
      {tab === "sell" && <>
        <Card><h2 className="mb-3 font-semibold">{L("Mercadoria que tens", "Loot you hold", "Botín que tienes")} · <span className="tabular-nums">{money(lootTotal(p))}</span></h2>
          <form className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_12rem_8rem_auto]" onSubmit={(e) => { e.preventDefault(); const id = uid(); put({ [`loot/${id}`]: { id, label: f.label.trim() || K[f.kind], kind: f.kind, value: Number(f.value) || 0 } }); setF({ ...f, label: "", value: "" }); }}><Input label={L("Nome", "Name", "Nombre")} maxLength={60} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} /><Select label={L("Tipo", "Type", "Tipo")} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Loot["kind"] })} options={KINDS.map((k) => [k, K[k]])} /><Input label={L("Valor no jogo, $", "In-game value, $", "Valor en el juego, $")} type="number" min={0} inputMode="numeric" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /><Button type="submit" v="primary">{L("Juntar", "Add", "Añadir")}</Button></form>
          <ul className="mt-3">{p.loot.map((x) => { const b = best(x.kind); return <li key={x.id} className="flex min-h-14 flex-wrap items-center gap-2 border-t border-white/8 py-2"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.label} · {money(x.value)}</span>{b ? <button type="button" className="text-sm text-pinkish" onClick={() => open(b.id)}>{L("Vender em", "Sell at", "Vender en")} {b.name}</button> : <span className="text-sm text-dim">{L("Comprador não confirmado", "Buyer unconfirmed", "Comprador no confirmado")}</span>}</span><Button small onClick={() => { if (x.value > 0) act.txn(x.value, `${L("Venda", "Sale", "Venta")}: ${x.label}`); put({ [`loot/${x.id}`]: null }); }}>{L("Vendido", "Sold", "Vendido")}</Button><button type="button" aria-label={`${L("Apagar", "Delete", "Eliminar")} ${x.label}`} onClick={() => put({ [`loot/${x.id}`]: null })} className="grid size-9 place-items-center text-dim"><Trash2 size={16} /></button></li>; })}</ul></Card>
        <Section title={L("Quem paga melhor", "Who pays best", "Quién paga mejor")}><div className="overflow-x-auto rounded-2xl bg-s1 px-4"><table className="w-full min-w-[34rem] text-left"><thead className="text-sm text-dim"><tr><th className="py-3 font-medium">{L("Comprador", "Buyer", "Comprador")}</th>{(["jewelry", "narcotics", "bills"] as const).map((k) => <th key={k} className="font-medium">{K[k]}</th>)}</tr></thead><tbody>{fences.map((e) => <tr key={e.id} className="border-t border-white/8"><td className="py-3 pr-3"><button type="button" onClick={() => open(e.id)} className="text-left font-medium text-pinkish">{e.name}</button><span className="block text-sm text-dim">{area(e)} · {L("Capítulo", "Chapter", "Capítulo")} {e.ch}</span></td>{(["jewelry", "narcotics", "bills"] as const).map((k) => <td key={k} className={e.d.pays![k] === 4 ? "font-semibold text-emerald-300" : ""}>{LV[e.d.pays![k]]}</td>)}</tr>)}</tbody></table></div></Section></>}
      {tab === "items" && <><Input label={L("Procurar objeto", "Find an item", "Buscar objeto")} type="search" value={q} onChange={(e) => setQ(e.target.value)} /><Row className="mt-3"><Chip on={!c} onClick={() => setC("")}>{L("Todos", "All", "Todos")}</Chip>{["weapon", "gear", "watch", "loot", "consumable"].map((k) => <Chip key={k} on={c === k} onClick={() => setC(k)}>{cat(k, lang)}</Chip>)}<Chip on={own} onClick={() => setOwn(!own)}>{L("No inventário", "Owned", "En el inventario")}</Chip></Row>
        <div className="mt-4 grid gap-2 lg:grid-cols-2">{items.map((e) => <EntityRow key={e.id} e={e} extra={[cat(e.cat, lang), area(e), e.d.equip ? L("Equipável", "Equippable", "Equipable") : undefined].filter(Boolean).join(" · ")} right={<input type="checkbox" className="size-6 accent-pink-500" aria-label={`${L("Tenho", "I have", "Tengo")} ${e.name}`} checked={!!p.items[e.id]} onChange={() => put({ [`item/${e.id}`]: p.items[e.id] ? null : 1 })} />} />)}</div>{!items.length && <Empty>{L("Nenhum objeto com estes filtros.", "No items match.", "Ningún objeto con estos filtros.")}</Empty>}</>}
      {tab === "people" && <div className="grid gap-3 lg:grid-cols-2">{(ix.byType.get("character") ?? []).filter((e) => e.d.role !== "protagonist").map((e) => { const h = hiddenBySpoiler(e, p) || (!p.spoilers && (e.ch ?? 1) > p.chapter); return <button key={e.id} type="button" onClick={() => open(e.id)} className="rounded-2xl bg-s1 p-4 text-left hover:bg-s2"><span className="flex items-center justify-between gap-2"><span className="text-lg font-semibold">{e.name}</span><Tag tone={(e.ch ?? 1) <= p.chapter ? "green" : undefined}>{L("Capítulo", "Chapter", "Capítulo")} {e.ch}</Tag></span><span className="mt-1 block text-dim">{h ? L("Aparece mais à frente na história.", "Appears later in the story.", "Aparece más adelante en la historia.") : pick(e.note, lang)}</span></button>; })}</div>}
    </Page>
  );
}
