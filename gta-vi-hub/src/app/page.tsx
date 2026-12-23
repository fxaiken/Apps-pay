"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Mic, Sparkles } from "lucide-react";
import { money, moneyRange, title, translated } from "@/lib/text";
import { completion, hiddenBySpoiler, nextMission, missionsSorted, isDone } from "@/lib/progress";
import { pendingTotal } from "@/lib/finance";
import { slots } from "@/lib/garage";
import { useActions, useApp } from "@/components/app-context";
import { put } from "@/components/client-store";
import { EntityRow } from "@/components/entity";
import { Horizon } from "@/components/horizon";
import { REL, startAt } from "@/components/labels";
import { Bar, Button, Card, Chip, Input, Page, Row, Section } from "@/components/ui";

function Onboarding() {
  const { L } = useApp(); const act = useActions();
  const [plat, setPlat] = useState<"ps5" | "xbox">("ps5"); const [ch, setCh] = useState(1); const [m, setM] = useState(""); const [sp, setSp] = useState(false);
  return (
    <Page title={L("Em que ponto estás?", "Where are you in the story?", "¿En qué punto estás?")} sub={L("A app usa isto para te mostrar só o que já consegues fazer. Podes mudar tudo no perfil.", "The app uses this to show only what you can already do. Change it any time in your profile.", "La app usa esto para mostrarte solo lo que ya puedes hacer. Puedes cambiarlo en tu perfil.")}>
      <form className="max-w-lg space-y-6" onSubmit={(e) => { e.preventDefault(); put({ onboarded: true, platform: plat, chapter: ch, spoilers: sp }); const n = Number(m); if (n > 0) act.setBalance(n); }}>
        <fieldset><legend className="mb-2 font-semibold">{L("Consola", "Console", "Consola")}</legend><Row><Chip on={plat === "ps5"} onClick={() => setPlat("ps5")}>PS5</Chip><Chip on={plat === "xbox"} onClick={() => setPlat("xbox")}>Xbox Series X|S</Chip></Row></fieldset>
        <fieldset><legend className="mb-2 font-semibold">{L("Capítulo atual", "Current chapter", "Capítulo actual")}</legend><Row>{[1, 2, 3, 4, 5].map((c) => <Chip key={c} on={ch === c} onClick={() => setCh(c)}>{c}</Chip>)}</Row></fieldset>
        <Input label={L("Dinheiro no jogo, em $", "In-game money, in $", "Dinero en el juego, en $")} inputMode="numeric" type="number" min={0} max={999999999} value={m} onChange={(e) => setM(e.target.value)} placeholder="0" />
        <label className="flex items-center gap-3"><input type="checkbox" className="size-5 accent-pink-500" checked={!sp} onChange={(e) => setSp(!e.target.checked)} />{L("Esconder spoilers da história", "Hide story spoilers", "Ocultar spoilers de la historia")}</label>
        <Button v="primary" type="submit">{L("Começar", "Get started", "Empezar")}</Button>
      </form>
    </Page>
  );
}

export default function Home() {
  const { L, p, ix, lang, open } = useApp(); const act = useActions(); const router = useRouter();
  const [q, setQ] = useState("");
  if (!ix) return null;
  if (!p.onboarded) return <Onboarding />;
  const next = nextMission(p, ix); const hide = next && hiddenBySpoiler(next, p);
  const mains = missionsSorted(ix).filter((m) => m.d.kind === "main" && m.ch === p.chapter);
  const done = mains.filter((m) => isDone(m, p)).length;
  const pend = pendingTotal(p), full = completion(p, ix), g = slots(p, ix);
  const fav = Object.keys(p.fav).map((id) => ix.byId.get(id)).filter((e) => !!e).slice(0, 4);
  const asks = [L("Qual é o carro mais rápido no meu capítulo?", "What is the fastest car in my chapter?", "¿Cuál es el coche más rápido en mi capítulo?"), L("Onde vendo mercadoria roubada?", "Where do I sell stolen goods?", "¿Dónde vendo mercancía robada?"), L("Porque não consigo registar este veículo?", "Why can't I register this vehicle?", "¿Por qué no puedo registrar este vehículo?")];
  return (
    <Page title={p.name ? L(`Olá, ${p.name}`, `Hi, ${p.name}`, `Hola, ${p.name}`) : L("Pronto para jogar", "Ready to play", "Listo para jugar")}>
      <div className="relative overflow-hidden rounded-3xl bg-s1">
        <Horizon className="absolute inset-0 size-full" /><div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/10" />
        <div className="relative flex min-h-72 flex-col justify-end p-5 sm:p-7">
          {next ? <><p className="text-sm font-medium text-white/85">{L("Próxima missão", "Next mission", "Siguiente misión")} · {L("Capítulo", "Chapter", "Capítulo")} {next.ch ?? p.chapter}</p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{hide ? L("Escondida (spoilers)", "Hidden (spoilers)", "Oculta (spoilers)") : next.name}</h2>
            {!hide && <p className="mt-1 text-white/85">{[translated(next, lang), startAt(next.d.start, lang), moneyRange(next.d.money, lang)].filter((x, i, a) => x && a.indexOf(x) === i && x !== next.name).join(" · ")}</p>}
            <div className="mt-4 flex flex-wrap gap-2"><Button v="primary" onClick={() => open(next.id)}>{L("Ver passos", "See steps", "Ver pasos")}</Button><Button className="bg-white/18 backdrop-blur" onClick={() => act.setMission(next, "done")}>{L("Já concluí", "Already done", "Ya la hice")}</Button></div></>
            : <><h2 className="text-3xl font-bold">{L("Nada disponível agora", "Nothing available now", "Nada disponible ahora")}</h2><p className="mt-1 text-white/85">{L("Confirma o capítulo e o dinheiro no perfil.", "Check your chapter and money in your profile.", "Comprueba el capítulo y el dinero en tu perfil.")}</p></>}
        </div>
      </div>

      <form className="mt-4 flex items-center gap-2 rounded-2xl bg-s1 p-2 pl-4" onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `/assistant?q=${encodeURIComponent(q)}` : "/assistant"); }}>
        <Sparkles size={19} className="shrink-0 text-pinkish" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label={L("Pergunta ao assistente", "Ask the assistant", "Pregunta al asistente")} placeholder={L("Pergunta algo sobre o jogo", "Ask anything about the game", "Pregunta algo sobre el juego")} className="min-h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-dim" />
        <Link href="/assistant?mic=1" aria-label={L("Falar", "Speak", "Hablar")} className="grid size-11 place-items-center rounded-full bg-s3 hover:bg-s4"><Mic size={18} /></Link>
      </form>
      <Row className="mt-3">{asks.map((a) => <Chip key={a} onClick={() => router.push(`/assistant?q=${encodeURIComponent(a)}`)}>{a}</Chip>)}</Row>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link href="/finance"><Card className="h-full hover:bg-s2"><p className="text-sm text-dim">{L("Saldo", "Balance", "Saldo")}</p><p className="mt-0.5 text-xl font-bold tabular-nums">{money(p.balance)}</p><p className="text-sm text-dim">{pend ? L(`${money(pend)} por receber`, `${money(pend)} pending`, `${money(pend)} por cobrar`) : L("Nada pendente", "Nothing pending", "Nada pendiente")}</p></Card></Link>
        <Link href="/missions"><Card className="h-full hover:bg-s2"><p className="text-sm text-dim">{L("Capítulo", "Chapter", "Capítulo")} {p.chapter}</p><p className="mt-0.5 text-xl font-bold tabular-nums">{done}/{mains.length}</p><div className="mt-2.5"><Bar value={mains.length ? (done / mains.length) * 100 : 0} label={L("Progresso do capítulo", "Chapter progress", "Progreso del capítulo")} /></div></Card></Link>
        <Link href="/couple"><Card className="h-full hover:bg-s2"><p className="text-sm text-dim">{L("Relação", "Relationship", "Relación")}</p><p className="mt-0.5 text-lg font-bold leading-snug">{REL[p.rel]}</p></Card></Link>
        <Link href="/garage"><Card className="h-full hover:bg-s2"><p className="text-sm text-dim">{L("Garagem", "Garage", "Garaje")}</p><p className="mt-0.5 text-xl font-bold tabular-nums">{p.cars.length}</p><p className="text-sm text-dim">{L(`${Math.max(0, g.free)} lugares livres`, `${Math.max(0, g.free)} free slots`, `${Math.max(0, g.free)} plazas libres`)}</p></Card></Link>
      </div>

      <Link href="/plan" className="mt-4 flex items-center justify-between gap-4 rounded-2xl bg-s1 p-4 hover:bg-s2"><span><span className="block font-semibold">{L("O que devo fazer agora?", "What should I do now?", "¿Qué debo hacer ahora?")}</span><span className="text-sm text-dim">{p.plan ? L(`Sessão em curso: ${p.plan.tasks.filter((t) => t.done).length}/${p.plan.tasks.length} tarefas`, `Session in progress: ${p.plan.tasks.filter((t) => t.done).length}/${p.plan.tasks.length} tasks`, `Sesión en curso: ${p.plan.tasks.filter((t) => t.done).length}/${p.plan.tasks.length} tareas`) : L("Monta uma sessão para o tempo que tens", "Build a session for the time you have", "Monta una sesión para el tiempo que tienes")}</span></span><ArrowRight className="shrink-0 text-pinkish" /></Link>
      <Link href="/secrets?tab=full" className="mt-3 block rounded-2xl bg-s1 p-4 hover:bg-s2"><span className="mb-2 flex justify-between font-semibold"><span>{L("Caminho para os 100%", "Road to 100%", "Camino al 100%")}</span><span className="tabular-nums">{full.pct}%</span></span><Bar value={full.pct} label="100%" /></Link>
      {fav.length > 0 && <Section title={L("Favoritos", "Favorites", "Favoritos")}><div className="grid gap-2 sm:grid-cols-2">{fav.map((e) => <EntityRow key={e.id} e={e} extra={title(e, lang) === e.name ? undefined : ""} />)}</div></Section>}
      <p className="mt-10 text-sm text-dim">{L("Projeto independente de fãs, sem ligação à Rockstar Games ou à Take-Two.", "Independent fan project, not affiliated with Rockstar Games or Take-Two.", "Proyecto independiente de fans, sin relación con Rockstar Games ni Take-Two.")} <Link href="/sources" className="underline">{L("Fontes", "Sources", "Fuentes")}</Link></p>
    </Page>
  );
}
