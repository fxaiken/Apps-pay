"use client";
import { useState } from "react";
import { Check, RefreshCw, X } from "lucide-react";
import type { Json, Plan, PlanTask } from "@/lib/store";
import { GOALS, makePlan, minutesFor, type GoalId } from "@/lib/planner";
import { hiddenBySpoiler } from "@/lib/progress";
import { title } from "@/lib/text";
import { useActions, useApp } from "@/components/app-context";
import { put } from "@/components/client-store";
import { useArea } from "@/components/entity";
import { cat } from "@/components/labels";
import { Bar, Button, Chip, cx, Empty, Page, Row, Section } from "@/components/ui";

export default function PlanPage() {
  const { L, p, ix, lang, open } = useApp(); const act = useActions(); const area = useArea();
  const [goal, setGoal] = useState<GoalId>("story"); const [min, setMin] = useState(60); const [empty, setEmpty] = useState(false);
  if (!ix) return null;
  const G: Record<GoalId, string> = { story: L("História", "Story", "Historia"), money: L("Dinheiro", "Money", "Dinero"), rare: L("Carros raros", "Rare cars", "Coches raros"), couple: L("Relação", "Relationship", "Relación"), explore: L("Explorar", "Explore", "Explorar"), gear: L("Equipamento", "Gear", "Equipo"), full: "100%" };
  const save = (x: Plan | null) => put({ plan: x as unknown as Json });
  const plan = p.plan;
  const doneOf = (t: PlanTask) => { const e = t.ref ? ix.byId.get(t.ref) : undefined; return !!t.done || (e?.type === "mission" ? p.missions[e.id] === "done" : e ? !!p.found[e.id] || !!p.items[e.id] : false); };
  const build = (g: GoalId, m: number, skip: string[] = []) => { const tasks = makePlan(g, m, p, ix, skip); setEmpty(!tasks.length); save(tasks.length ? { goal: g, minutes: m, tasks, t: Date.now() } : null); };
  const finish = (t: PlanTask) => {
    if (!plan) return; const e = t.ref ? ix.byId.get(t.ref) : undefined; const now = !doneOf(t);
    if (e?.type === "mission") act.setMission(e, now ? "done" : null);
    else if (e && (e.type === "secret" || e.type === "operation")) act.complete(e, now);
    save({ ...plan, tasks: plan.tasks.map((x) => (x.id === t.id ? { ...x, done: now } : x)) });
  };
  const swap = (t: PlanTask) => { if (!plan) return; const others = plan.tasks.filter((x) => x.id !== t.id); const n = makePlan(plan.goal as GoalId, t.min, p, ix, plan.tasks.map((x) => x.id))[0]; save({ ...plan, tasks: n ? plan.tasks.map((x) => (x.id === t.id ? n : x)) : others }); };
  const extend = () => { if (!plan) return; const m = makePlan(plan.goal as GoalId, 60, p, ix, plan.tasks.map((x) => x.id)); save({ ...plan, tasks: [...plan.tasks, ...m] }); };
  const nd = plan?.tasks.filter(doneOf).length ?? 0;
  return (
    <Page title={L("O que devo fazer agora?", "What should I do now?", "¿Qué debo hacer ahora?")} sub={L(`Sessão para o capítulo ${p.chapter}, com o que já tens disponível.`, `A session for Chapter ${p.chapter}, using what you have unlocked.`, `Una sesión para el capítulo ${p.chapter}, con lo que ya tienes disponible.`)}>
      <h2 className="mb-2 font-semibold">{L("Quanto tempo tens?", "How much time do you have?", "¿Cuánto tiempo tienes?")}</h2>
      <Row>{[30, 60, 90, 120, 180].map((m) => <Chip key={m} on={min === m} onClick={() => setMin(m)}>{m < 60 ? `${m} min` : `${m / 60} h`}</Chip>)}</Row>
      <h2 className="mb-2 mt-5 font-semibold">{L("Objetivo", "Goal", "Objetivo")}</h2>
      <Row>{GOALS.map((g) => <Chip key={g} on={goal === g} onClick={() => setGoal(g)}>{G[g]}</Chip>)}</Row>
      <Button v="primary" className="mt-5" onClick={() => build(goal, min)}>{plan ? L("Criar nova sessão", "Create new session", "Crear nueva sesión") : L("Criar sessão", "Create session", "Crear sesión")}</Button>
      {empty && !plan && <div className="mt-6"><Empty>{L("Não há atividades confirmadas para este objetivo no teu capítulo.", "No confirmed activities for this goal in your chapter.", "No hay actividades confirmadas para este objetivo en tu capítulo.")}</Empty></div>}
      {plan && <Section title={`${G[plan.goal as GoalId] ?? ""} · ${plan.minutes} min`} action={<Button small v="ghost" onClick={() => save(null)}>{L("Terminar", "End", "Terminar")}</Button>}>
        <Bar value={(nd / plan.tasks.length) * 100} label={L("Sessão", "Session", "Sesión")} />
        <ol className="mt-4 space-y-2">{plan.tasks.map((t) => { const e = t.ref ? ix.byId.get(t.ref) : undefined; const d = doneOf(t); return (
          <li key={t.id} className="flex items-center gap-1 rounded-2xl bg-s1 pr-2">
            <button type="button" aria-pressed={d} aria-label={`${L("Concluir", "Complete", "Completar")}: ${e ? title(e, lang) : t.label}`} onClick={() => finish(t)} className="grid min-h-16 w-14 shrink-0 place-items-center"><span className={cx("grid size-7 place-items-center rounded-full border-2", d ? "border-transparent bg-sun text-black" : "border-white/35")}>{d && <Check size={17} strokeWidth={3} />}</span></button>
            <button type="button" className="min-w-0 flex-1 py-3 text-left" onClick={() => e && open(e.id)}><span className={cx("block truncate font-semibold", d && "text-dim line-through")}>{e ? (hiddenBySpoiler(e, p) ? L("Missão com spoilers", "Spoiler mission", "Misión con spoilers") : title(e, lang)) : t.label}</span><span className="block truncate text-sm text-dim">{e && [cat(e.type, lang), area(e), `~${minutesFor(e, p)} min`].filter(Boolean).join(" · ")}</span></button>
            {!d && <button type="button" onClick={() => swap(t)} aria-label={L("Trocar tarefa", "Swap task", "Cambiar tarea")} className="grid size-11 place-items-center rounded-full text-dim hover:bg-s3"><RefreshCw size={17} /></button>}
            <button type="button" onClick={() => save({ ...plan, tasks: plan.tasks.filter((x) => x.id !== t.id) })} aria-label={L("Remover tarefa", "Remove task", "Quitar tarea")} className="grid size-11 place-items-center rounded-full text-dim hover:bg-s3"><X size={17} /></button>
          </li>); })}</ol>
        {nd === plan.tasks.length && <div className="mt-4 rounded-2xl bg-s2 p-4"><p className="font-semibold">{L("Sessão concluída.", "Session complete.", "Sesión completada.")}</p><Button v="primary" className="mt-3" onClick={extend}>{L("Mais uma hora", "One more hour", "Una hora más")}</Button></div>}
        <p className="mt-4 text-sm text-dim">{L("Os minutos são blocos de planeamento da app ou os teus tempos cronometrados. As fontes não dão durações verificadas.", "Minutes are the app's planning blocks or your own timed runs. Sources give no verified lengths.", "Los minutos son bloques de planificación de la app o tus tiempos cronometrados. Las fuentes no dan duraciones verificadas.")}</p>
      </Section>}
    </Page>
  );
}
