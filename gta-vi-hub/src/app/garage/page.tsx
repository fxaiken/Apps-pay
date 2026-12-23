"use client";
import { useState } from "react";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import type { Entity } from "@/lib/types";
import type { Json, OwnedCar } from "@/lib/store";
import { carEntity, collectionValue, isUnique, registerIssues, slots, type RegisterIssue, type Tracker } from "@/lib/garage";
import { search } from "@/lib/search";
import { money, pick } from "@/lib/text";
import { useActions, useApp } from "@/components/app-context";
import { put, uid } from "@/components/client-store";
import { EntityRow, useArea } from "@/components/entity";
import { Button, Card, Empty, Input, Page, Section, Select, Sheet, Tag } from "@/components/ui";

function CarForm({ car, onClose }: { car: OwnedCar; onClose: () => void }) {
  const { L, ix } = useApp(); const [c, setC] = useState(car); const [q, setQ] = useState("");
  const e = ix?.byId.get(c.vehicle);
  const hits = ix && q ? search(ix, q, { types: ["vehicle"], limit: 8 }) : [];
  const n = (s: string) => (s === "" ? undefined : Math.max(0, Number(s)));
  return <Sheet title={car.vehicle ? L("Editar veículo", "Edit vehicle", "Editar vehículo") : L("Registar veículo", "Add vehicle", "Registrar vehículo")} onClose={onClose}>
    <form className="space-y-4" onSubmit={(x) => { x.preventDefault(); if (!e) return; put({ [`car/${c.id}`]: JSON.parse(JSON.stringify(c)) as Json }); onClose(); }}>
      {e ? <div className="flex items-center justify-between rounded-2xl bg-s2 px-4 py-3"><span><span className="block font-semibold">{e.name}</span><span className="text-sm text-dim">{e.d.real}</span></span><Button small v="ghost" onClick={() => setC({ ...c, vehicle: "" })}>{L("Trocar", "Change", "Cambiar")}</Button></div>
        : <div><Input autoFocus label={L("Modelo do jogo ou carro real", "In-game model or real car", "Modelo del juego o coche real")} type="search" value={q} onChange={(x) => setQ(x.target.value)} /><ul className="mt-2">{hits.map(({ e: h }) => <li key={h.id}><button type="button" className="min-h-12 w-full rounded-xl px-3 text-left hover:bg-s2" onClick={() => setC({ ...c, vehicle: h.id, ...(typeof h.d.sell === "number" ? { value: h.d.sell } : {}) })}>{h.name} <span className="text-sm text-dim">{h.d.real}</span></button></li>)}</ul></div>}
      <Input label={L("Nome teu, opcional", "Your name for it, optional", "Tu nombre, opcional")} maxLength={40} value={c.nick ?? ""} onChange={(x) => setC({ ...c, nick: x.target.value || undefined })} />
      <div className="grid grid-cols-2 gap-3"><Input label={L("Valor de venda, $", "Sale value, $", "Valor de venta, $")} type="number" min={0} inputMode="numeric" value={c.value ?? ""} onChange={(x) => setC({ ...c, value: n(x.target.value) })} /><Input label={L("Pagaste, $", "You paid, $", "Pagaste, $")} type="number" min={0} inputMode="numeric" value={c.paid ?? ""} onChange={(x) => setC({ ...c, paid: n(x.target.value) })} /></div>
      <Select label={L("Onde está", "Where it is", "Dónde está")} value={c.personal ?? "garage"} onChange={(x) => setC({ ...c, personal: x.target.value === "garage" ? undefined : (x.target.value as "jason" | "lucia") })} options={[["garage", L("Garagem", "Garage", "Garaje")], ["jason", L("Veículo pessoal do Jason", "Jason's personal vehicle", "Vehículo personal de Jason")], ["lucia", L("Veículo pessoal da Lucia", "Lucia's personal vehicle", "Vehículo personal de Lucia")]]} />
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-pink-500" checked={c.registered} onChange={(x) => setC({ ...c, registered: x.target.checked })} />{L("Já está registado no jogo", "Already registered in the game", "Ya está registrado en el juego")}</label>
      <Button v="primary" type="submit" disabled={!e}>{L("Guardar", "Save", "Guardar")}</Button>
    </form></Sheet>;
}
export default function Garage() {
  const { L, p, ix, lang, open } = useApp(); const act = useActions(); const area = useArea();
  const [edit, setEdit] = useState<OwnedCar | null>(null); const [sell, setSell] = useState<OwnedCar | null>(null); const [price, setPrice] = useState(""); const [tr, setTr] = useState<Tracker>("unknown");
  if (!ix) return null;
  const s = slots(p, ix); const garages = (ix.byType.get("place") ?? []).filter((g) => g.cat === "garage");
  const wish = Object.keys(p.wish).map((id) => ix.byId.get(id)).filter((x): x is Entity => !!x);
  const why: Record<RegisterIssue, string> = {
    "no-slot": L("Não tens lugares livres nas garagens que marcaste como tuas.", "No free slots in the garages you marked as owned.", "No tienes plazas libres en los garajes marcados como tuyos."),
    "tracker-ch2": L("Sem localizador: só a partir do capítulo 2, com o Moses.", "No tracker: from Chapter 2, through Moses.", "Sin rastreador: desde el capítulo 2, con Moses."),
    "tracker-ch3": L("Localizador normal: precisas do capítulo 3.", "Standard tracker: you need Chapter 3.", "Rastreador normal: necesitas el capítulo 3."),
    "tracker-ch4": L("Localizador avançado: só depois de Dale Mamba.", "Advanced tracker: only after Dale Mamba.", "Rastreador avanzado: solo después de Dale Mamba."),
    "moses-no": L("O Moses não aceita este modelo.", "Moses does not take this model.", "Moses no acepta este modelo."),
    "tracker-unknown": L("Escolhe o tipo de localizador que o jogo mostra para veres a causa.", "Choose the tracker type shown in the game to see the cause.", "Elige el tipo de rastreador que muestra el juego para ver la causa."),
  };
  const issues = registerIssues(p, ix, tr);
  return (
    <Page title={L("A minha garagem", "My garage", "Mi garaje")} action={<Button v="primary" onClick={() => setEdit({ id: uid(), vehicle: "", registered: true, t: Date.now() })}><Plus size={18} />{L("Registar veículo", "Add vehicle", "Registrar vehículo")}</Button>}>
      <div className="grid grid-cols-3 gap-3"><Card><p className="text-sm text-dim">{L("Veículos", "Vehicles", "Vehículos")}</p><p className="text-xl font-bold tabular-nums">{p.cars.length}</p></Card><Card><p className="text-sm text-dim">{L("Lugares livres", "Free slots", "Plazas libres")}</p><p className="text-xl font-bold tabular-nums">{Math.max(0, s.free)}/{s.total}</p></Card><Card><p className="text-sm text-dim">{L("Valor", "Value", "Valor")}</p><p className="text-xl font-bold tabular-nums">{money(collectionValue(p))}</p></Card></div>
      {s.full && <p className="mt-3 flex gap-2.5 rounded-2xl bg-orange-500/12 px-4 py-3 text-orange-200"><AlertTriangle size={19} className="mt-0.5 shrink-0" />{s.total ? L("Garagens cheias. Liberta um lugar ou compra outra antes de registar.", "Garages full. Free a slot or buy another before registering.", "Garajes llenos. Libera una plaza o compra otro antes de registrar.") : L("Marca em baixo as garagens que já tens para contar os lugares.", "Mark the garages you own below to count slots.", "Marca abajo los garajes que ya tienes para contar las plazas.")}</p>}
      <Section title={L("Veículos", "Vehicles", "Vehículos")}>{p.cars.length ? <ul className="grid gap-2 lg:grid-cols-2">{p.cars.map((c) => { const e = carEntity(c, ix); return <li key={c.id} className="rounded-2xl bg-s1 p-4"><div className="flex items-start justify-between gap-2"><button type="button" className="text-left" onClick={() => e && open(e.id)}><span className="block font-semibold">{c.nick || e?.name}</span><span className="text-sm text-dim">{c.nick ? e?.name : e?.d.real}</span></button><span className="font-semibold tabular-nums">{c.value !== undefined ? money(c.value) : "—"}</span></div>
        <div className="mt-2 flex flex-wrap gap-1.5"><Tag tone={c.registered ? "green" : "orange"}>{c.registered ? L("Registado", "Registered", "Registrado") : L("Por registar", "Not registered", "Sin registrar")}</Tag>{c.personal && <Tag tone="blue">{c.personal === "jason" ? "Jason" : "Lucia"}</Tag>}{isUnique(e) && <Tag tone="violet">{L("Único", "Unique", "Único")}</Tag>}</div>
        <div className="mt-3 flex gap-2"><Button small onClick={() => setEdit(c)}>{L("Editar", "Edit", "Editar")}</Button><Button small onClick={() => { setSell(c); setPrice(String(c.value ?? "")); }}>{L("Vender", "Sell", "Vender")}</Button><button type="button" aria-label={L("Remover da lista", "Remove from list", "Quitar de la lista")} className="ml-auto grid size-9 place-items-center text-dim hover:text-white" onClick={() => put({ [`car/${c.id}`]: null })}><Trash2 size={17} /></button></div></li>; })}</ul> : <Empty>{L("Ainda não registaste nenhum veículo.", "You have not added any vehicles.", "Aún no has registrado ningún vehículo.")}</Empty>}</Section>
      <Section title={L("Porque não consigo registar?", "Why can't I register it?", "¿Por qué no puedo registrarlo?")}><Card><Select label={L("Localizador do veículo", "Vehicle tracker", "Rastreador del vehículo")} value={tr} onChange={(e) => setTr(e.target.value as Tracker)} options={[["unknown", L("Não sei", "Not sure", "No lo sé")], ["none", L("Sem localizador", "None", "Sin rastreador")], ["standard", L("Normal", "Standard", "Normal")], ["advanced", L("Avançado", "Advanced", "Avanzado")]]} /><ul className="mt-3 list-disc space-y-1.5 pl-5">{issues.map((i) => <li key={i}>{why[i]}</li>)}</ul>{!issues.length && <p className="mt-3">{L("Pelo teu progresso, já deves conseguir registar. Procura Register no menu do veículo.", "Based on your progress you should be able to register it. Look for Register in the vehicle menu.", "Según tu progreso ya deberías poder registrarlo. Busca Register en el menú del vehículo.")}</p>}<Button small v="ghost" className="mt-2 -ml-3" onClick={() => open("guide-register")}>{L("Ver guia e fontes", "See guide and sources", "Ver guía y fuentes")}</Button></Card></Section>
      <Section title={L("Garagens", "Garages", "Garajes")}><div className="grid gap-2 lg:grid-cols-2">{garages.map((g) => <EntityRow key={g.id} e={g} extra={[area(g), g.d.slots && `${g.d.slots} ${L("lugares", "slots", "plazas")}`, g.d.price ? money(g.d.price) : undefined].filter(Boolean).join(" · ")} right={<input type="checkbox" aria-label={`${L("Tenho", "I own", "Tengo")} ${g.name}`} className="size-6 accent-pink-500" checked={!!p.garages[g.id]} onChange={() => put({ [`garage/${g.id}`]: p.garages[g.id] ? null : true })} />} />)}</div></Section>
      <Section title={L("Desejados", "Wishlist", "Deseados")}>{wish.length ? <div className="grid gap-2 lg:grid-cols-2">{wish.map((e) => <EntityRow key={e.id} e={e} />)}</div> : <Empty>{L("Abre um veículo e toca em Desejado.", "Open a vehicle and tap Wishlist.", "Abre un vehículo y toca Deseado.")}</Empty>}</Section>
      {edit && <CarForm car={edit} onClose={() => setEdit(null)} />}
      {sell && <Sheet title={L("Vender veículo", "Sell vehicle", "Vender vehículo")} onClose={() => setSell(null)}><form className="space-y-4" onSubmit={(x) => { x.preventDefault(); const e = carEntity(sell, ix); if (Number(price) > 0) act.txn(Number(price), `${L("Venda", "Sale", "Venta")}: ${sell.nick ?? e?.name ?? ""}`, sell.vehicle); put({ [`car/${sell.id}`]: null }); setSell(null); }}>
        {isUnique(carEntity(sell, ix)) && <div className="rounded-2xl bg-orange-500/12 p-4 text-orange-200"><p className="font-semibold">{L("Este veículo é único e a venda pode ser irreversível.", "This vehicle is unique and selling may be irreversible.", "Este vehículo es único y la venta puede ser irreversible.")}</p><p className="mt-1">{pick(ix.byId.get("guide-unique")?.note, lang)}</p></div>}
        <Input label={L("Dinheiro recebido, $", "Money received, $", "Dinero recibido, $")} type="number" min={0} inputMode="numeric" required value={price} onChange={(e) => setPrice(e.target.value)} /><Button v={isUnique(carEntity(sell, ix)) ? "danger" : "primary"} type="submit">{L("Confirmar venda", "Confirm sale", "Confirmar venta")}</Button></form></Sheet>}
    </Page>
  );
}
