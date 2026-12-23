"use client";
import { useMemo, useState } from "react";
import { pick } from "@/lib/text";
import { missionsSorted, missionState, nextMission, type MissionState } from "@/lib/progress";
import { useApp } from "@/components/app-context";
import { put } from "@/components/client-store";
import { EntityRow, useStateLabel } from "@/components/entity";
import { cat, startAt } from "@/components/labels";
import { Bar, Chip, Empty, Page, Row, Section } from "@/components/ui";

const TITLES: Record<number, string> = { 1: "Just Like Paradise", 2: "Paradise Lost", 3: "T**s Ass Drug Money", 4: "Vice City, Baby!", 5: "Top of the World, Ma" };
export default function Missions() {
  const { L, p, ix, lang } = useApp(); const label = useStateLabel();
  const [ch, setCh] = useState<number | null>(null); const [st, setSt] = useState<MissionState | "">(""); const [kind, setKind] = useState("");
  const c = ch ?? p.chapter;
  const list = useMemo(() => (ix ? missionsSorted(ix).filter((m) => (c === 0 ? !m.ch : m.ch === c)) : []), [ix, c]);
  if (!ix) return null;
  const shown = list.filter((m) => (!st || missionState(m, p, ix) === st) && (!kind || m.d.kind === kind));
  const mains = list.filter((m) => m.d.kind === "main"), done = mains.filter((m) => missionState(m, p, ix) === "done").length;
  const next = nextMission(p, ix);
  const pnr = list.find((m) => m.d.pnr && ["tourist-trap", "checking-out", "sunset", "protective-custody"].includes(m.id));
  return (
    <Page title={L("Missões", "Missions", "Misiones")} sub={L("Estado, passos e recompensas confirmadas de cada missão.", "Status, steps and confirmed rewards for each mission.", "Estado, pasos y recompensas confirmadas de cada misión.")}
      action={<label className="flex min-h-11 items-center gap-2.5 text-sm font-medium"><input type="checkbox" className="size-5 accent-pink-500" checked={!p.spoilers} onChange={(e) => put({ spoilers: !e.target.checked })} />{L("Sem spoilers", "No spoilers", "Sin spoilers")}</label>}>
      {next && <div className="mb-5"><p className="mb-2 text-sm font-medium text-dim">{L("Recomendada agora", "Recommended now", "Recomendada ahora")}</p><EntityRow e={next} extra={startAt(next.d.start, lang)} /></div>}
      <Row>{[1, 2, 3, 4, 5].map((n) => <Chip key={n} on={c === n} onClick={() => setCh(n)}>{L("Capítulo", "Chapter", "Capítulo")} {n}</Chip>)}<Chip on={c === 0} onClick={() => setCh(0)}>{L("Mundo aberto", "Open world", "Mundo abierto")}</Chip></Row>
      <Row className="mt-2">{(["", "available", "progress", "blocked", "done", "missed"] as const).map((s) => <Chip key={s} on={st === s} onClick={() => setSt(s)}>{s ? label(s) : L("Todos os estados", "Any status", "Todos los estados")}</Chip>)}</Row>
      <Row className="mt-2">{["", "main", "task", "optional", "stranger"].map((k) => <Chip key={k} on={kind === k} onClick={() => setKind(k)}>{k ? cat(k, lang) : L("Todos os tipos", "Any type", "Todos los tipos")}</Chip>)}</Row>
      <Section title={c === 0 ? L("Sem capítulo confirmado", "No confirmed chapter", "Sin capítulo confirmado") : `${L("Capítulo", "Chapter", "Capítulo")} ${c}${c <= p.chapter || p.spoilers ? ` · ${TITLES[c]}` : ""}`} action={mains.length > 0 && <span className="text-sm tabular-nums text-dim">{done}/{mains.length}</span>}>
        {mains.length > 0 && <div className="mb-4"><Bar value={(done / mains.length) * 100} label={L("Missões principais", "Main missions", "Misiones principales")} /></div>}
        {pnr?.d.pnr && missionState(pnr, p, ix) !== "done" && (c <= p.chapter || p.spoilers) && <p className="mb-3 rounded-2xl bg-orange-500/12 px-4 py-3 text-orange-200"><strong>{pnr.sp && !p.spoilers ? "Spoiler" : pnr.name}.</strong> {pick(pnr.d.pnr, lang)}</p>}
        <div className="grid gap-2 lg:grid-cols-2">{shown.map((m) => <EntityRow key={m.id} e={m} />)}</div>
        {!shown.length && <Empty>{L("Nenhuma missão com estes filtros.", "No missions match these filters.", "Ninguna misión con estos filtros.")}</Empty>}
      </Section>
    </Page>
  );
}
