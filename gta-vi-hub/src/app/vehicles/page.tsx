"use client";
import { useMemo, useState } from "react";
import type { Entity } from "@/lib/types";
import { search } from "@/lib/search";
import { money } from "@/lib/text";
import { vehicleChapter } from "@/lib/progress";
import { useApp } from "@/components/app-context";
import { EntityRow, StatBars, useArea } from "@/components/entity";
import { cat } from "@/components/labels";
import { Button, Card, Chip, Empty, Input, Page, Row, Sheet } from "@/components/ui";

const CLS = ["super", "sports", "suv", "muscle", "sedan", "coupe", "pickup", "offroad", "van", "bike"];
export default function Vehicles() {
  const { L, p, ix, lang } = useApp(); const area = useArea();
  const [q, setQ] = useState(""); const [c, setC] = useState(""); const [special, setSp] = useState(""); const [mine, setMine] = useState(false); const [n, setN] = useState(40); const [sort, setSort] = useState("");
  const [cmp, setCmp] = useState<string[]>([]); const [show, setShow] = useState(false);
  const list = useMemo(() => {
    if (!ix) return [];
    let r: Entity[] = q.trim() ? search(ix, q, { types: ["vehicle"], limit: 500 }).map((h) => h.e) : (ix.byType.get("vehicle") ?? []);
    const base = (v: Entity) => (v.d.base ? ix.byId.get(v.d.base)?.cat : v.cat);
    if (c) r = r.filter((v) => base(v) === c);
    if (special === "standout") r = r.filter((v) => v.cat === "standout");
    if (special === "notracker") r = r.filter((v) => v.d.tracker === "none" || v.d.trackerSpot);
    if (special === "character") r = r.filter((v) => v.d.character || /^(Raul|Moses|Vanessa|Dante|Andrew Node|Bret|Yago|Freddie|Kyle|Nancy|Finn|Sal|Dwnply|Boobie|Tyrone|Randy|Billy)['s]/i.test(v.name));
    if (special === "located") r = r.filter((v) => v.region);
    if (mine) r = r.filter((v) => { const x = vehicleChapter(v); return x !== undefined && x <= p.chapter; });
    const key = sort as "speed" | "accel" | "strength";
    if (sort) r = r.filter((v) => v.d.stats?.[key] !== undefined).sort((a, b) => b.d.stats![key]! - a.d.stats![key]!);
    return r;
  }, [ix, q, c, special, mine, sort, p.chapter]);
  if (!ix) return null;
  const ce = cmp.map((id) => ix.byId.get(id)!).filter(Boolean);
  const unk = <span className="text-dim">{L("Não confirmado", "Unconfirmed", "No confirmado")}</span>;
  return (
    <Page title={L("Veículos", "Vehicles", "Vehículos")} sub={L("Procura pelo nome do jogo ou pelo carro real: Urus, G-Wagon, Huracán, Porsche.", "Search by in-game name or real car: Urus, G-Wagon, Huracán, Porsche.", "Busca por el nombre del juego o el coche real: Urus, G-Wagon, Huracán, Porsche.")}>
      <Input label={L("Procurar veículo", "Find a vehicle", "Buscar vehículo")} type="search" value={q} onChange={(e) => { setQ(e.target.value); setN(40); }} placeholder="Urus" />
      <Row className="mt-3"><Chip on={!c} onClick={() => setC("")}>{L("Todas as classes", "All classes", "Todas las clases")}</Chip>{CLS.map((k) => <Chip key={k} on={c === k} onClick={() => setC(c === k ? "" : k)}>{cat(k, lang)}</Chip>)}</Row>
      <Row className="mt-2">{([["standout", cat("standout", lang)], ["notracker", L("Sem localizador", "No tracker", "Sin rastreador")], ["character", L("De personagens", "Character cars", "De personajes")], ["located", L("Com local confirmado", "Confirmed location", "Con lugar confirmado")]] as const).map(([k, t]) => <Chip key={k} on={special === k} onClick={() => setSp(special === k ? "" : k)}>{t}</Chip>)}<Chip on={mine} onClick={() => setMine(!mine)}>{L("No meu capítulo", "In my chapter", "En mi capítulo")}</Chip></Row>
      <Row className="mt-2">{([["speed", L("Mais rápidos", "Fastest", "Más rápidos")], ["accel", L("Melhor aceleração", "Best acceleration", "Mejor aceleración")], ["strength", L("Mais resistentes", "Strongest", "Más resistentes")]] as const).map(([k, t]) => <Chip key={k} on={sort === k} onClick={() => setSort(sort === k ? "" : k)}>{t}</Chip>)}</Row>
      <p className="mb-2 mt-5 text-sm text-dim">{list.length} {L("veículos", "vehicles", "vehículos")}{sort && L(" com valor medido nas fontes", " with a measured value in the sources", " con valor medido en las fuentes")}</p>
      <div className="grid gap-2 lg:grid-cols-2">{list.slice(0, n).map((v) => <EntityRow key={v.id} e={v} extra={[sort ? `${v.d.stats?.[sort as "speed"]}/10` : undefined, v.d.real ?? (v.d.base && ix.byId.get(v.d.base)?.d.real) ?? cat(v.cat, lang), area(v)].filter(Boolean).join(" · ")} right={<button type="button" aria-pressed={cmp.includes(v.id)} onClick={() => setCmp(cmp.includes(v.id) ? cmp.filter((x) => x !== v.id) : [...cmp, v.id].slice(-3))} className={`min-h-11 rounded-full px-2 text-sm font-medium ${cmp.includes(v.id) ? "text-pinkish" : "text-dim hover:text-white"}`}>{L("Comparar", "Compare", "Comparar")}</button>} />)}</div>
      {list.length > n && <div className="mt-4 text-center"><Button onClick={() => setN(n + 60)}>{L("Mostrar mais", "Show more", "Mostrar más")}</Button></div>}
      {!list.length && <Empty>{L("Nenhum veículo confirmado com estes filtros.", "No confirmed vehicles match these filters.", "Ningún vehículo confirmado con estos filtros.")}</Empty>}
      {cmp.length > 0 && <div className="glass fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 mx-auto flex max-w-lg items-center justify-between gap-2 rounded-full border border-white/10 p-2 pl-5 lg:bottom-6"><span className="truncate text-sm">{ce.map((e) => e.name).join(" · ")}</span><Button small v="primary" disabled={cmp.length < 2} onClick={() => setShow(true)}>{L("Comparar", "Compare", "Comparar")} {cmp.length}</Button></div>}
      {show && <Sheet title={L("Comparar veículos", "Compare vehicles", "Comparar vehículos")} onClose={() => setShow(false)} wide><div className="grid gap-3 sm:grid-cols-2">{ce.map((v) => <Card key={v.id} className="bg-s2"><h3 className="text-lg font-semibold">{v.name}</h3><p className="mb-3 text-sm text-dim">{v.d.real ?? (v.d.base && ix.byId.get(v.d.base)?.d.real) ?? cat(v.cat, lang)}</p>{v.d.stats ? <StatBars e={v} /> : <p className="text-sm text-dim">{L("Desempenho não confirmado", "Performance unconfirmed", "Rendimiento no confirmado")}</p>}
        <dl className="mt-4 space-y-1.5 text-sm">{([[L("Registo", "Registration", "Registro"), v.d.register !== undefined ? money(v.d.register) : unk], [L("Venda", "Sale", "Venta"), typeof v.d.sell === "number" ? money(v.d.sell) : v.d.randy ? money(v.d.randy) : v.d.moses_pay ? money(v.d.moses_pay) : unk], [L("Capítulo", "Chapter", "Capítulo"), vehicleChapter(v) ? `${vehicleChapter(v)}+` : unk], [L("Local", "Location", "Lugar"), area(v) ?? unk]] as [string, React.ReactNode][]).map(([k, x]) => <div key={k} className="flex justify-between gap-3"><dt className="text-dim">{k}</dt><dd className="text-right">{x}</dd></div>)}</dl></Card>)}</div></Sheet>}
    </Page>
  );
}
