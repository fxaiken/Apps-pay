"use client";
import type { Entity } from "@/lib/types";
import { pick } from "@/lib/text";
import { available } from "@/lib/progress";
import { useApp } from "@/components/app-context";
import { put } from "@/components/client-store";
import { EntityRow, useArea } from "@/components/entity";
import { REL } from "@/components/labels";
import { Card, cx, Page, Section } from "@/components/ui";

function G({ e }: { e?: Entity }) {
  const { L, lang, open } = useApp();
  return e ? <Card><h3 className="font-semibold">{lang === "en" ? e.name : (e.tr?.[lang] ?? e.name)}</h3><p className="mt-1 leading-relaxed text-white/85">{pick(e.note, lang)}</p><button type="button" onClick={() => open(e.id)} className="mt-1 min-h-9 text-sm font-medium text-pinkish">{L("Fontes", "Sources", "Fuentes")}</button></Card> : null;
}

export default function Couple() {
  const { L, p, ix, lang, open } = useApp(); const area = useArea();
  if (!ix) return null;
  const guide = (id: string) => ix.byId.get(`guide-${id}`);
  const acts = (ix.byType.get("activity") ?? []).filter((a) => a.cat === "couple");
  const now = acts.filter((a) => available(a, p, ix) !== "no"), later = acts.filter((a) => available(a, p, ix) === "no");
  const places = ix.byType.get("place") ?? []; const list = (c: string) => places.filter((x) => x.cat === c);
  return (
    <Page title="Jason & Lucia" sub={L("Escolhe o nível que vês no jogo e segue o que as fontes confirmam.", "Pick the level you see in the game and follow what sources confirm.", "Elige el nivel que ves en el juego y sigue lo que confirman las fuentes.")}>
      <div role="radiogroup" aria-label={L("Nível da relação", "Relationship level", "Nivel de la relación")} className="grid grid-cols-2 gap-2 lg:grid-cols-4">{REL.map((r, i) => <button key={r} type="button" role="radio" aria-checked={p.rel === i} onClick={() => put({ rel: i })} className={cx("min-h-20 rounded-2xl p-4 text-left font-semibold transition", p.rel === i ? "bg-sun text-black" : "bg-s1 hover:bg-s2")}><span className="block text-sm font-medium opacity-75">{i + 1}/4</span>{r}</button>)}</div>
      {p.rel < 2 && <div className="mt-4"><G e={guide("relationship")} /></div>}
      <Section title={L("Fazer agora", "Do now", "Hacer ahora")}><ul className="grid gap-2 lg:grid-cols-2">{now.map((a) => <li key={a.id} className="flex items-start gap-3 rounded-2xl bg-s1 p-4"><input type="checkbox" className="mt-0.5 size-6 shrink-0 accent-pink-500" aria-label={a.name} checked={!!p.checks[a.id]} onChange={() => put({ [`check/${a.id}`]: p.checks[a.id] ? null : true })} /><button type="button" className="text-left" onClick={() => open(a.id)}><span className={cx("block font-semibold", p.checks[a.id] && "text-dim line-through")}>{lang === "en" ? a.name : (a.tr?.[lang] ?? a.name)}</span><span className="text-sm text-dim">{pick(a.note, lang)}</span></button></li>)}</ul>
        {later.length > 0 && <p className="mt-3 text-sm text-dim">{later.length} {L("atividades abrem mais à frente na história.", "activities open later in the story.", "actividades se abren más adelante en la historia.")}</p>}</Section>
      <Section title={L("Comandos e troca de personagem", "Controls and switching", "Controles y cambio de personaje")}><div className="grid gap-3 lg:grid-cols-2"><G e={guide("kiss")} /><G e={guide("switch")} /></div><p className="mt-3 text-sm text-dim">{L("Só mostro comandos que uma fonte confirma. Se não houver botão para a tua consola, ainda não está confirmado.", "Only controls confirmed by a source are shown. If no button is listed for your console, it is not confirmed yet.", "Solo se muestran controles confirmados por una fuente. Si no hay botón para tu consola, aún no está confirmado.")}</p></Section>
      <Section title={L("Descanso, comida e forma", "Rest, food and fitness", "Descanso, comida y forma")}><div className="grid gap-3 lg:grid-cols-2"><G e={guide("eyes")} /><G e={guide("health")} /><G e={guide("gym")} /><G e={guide("levels")} /></div></Section>
      {([["gym", L("Ginásios", "Gyms", "Gimnasios")], ["clothing", L("Roupa", "Clothing", "Ropa")], ["salon", L("Aparência", "Appearance", "Apariencia")], ["restaurant", L("Restaurantes", "Restaurants", "Restaurantes")]] as const).map(([c, t]) => list(c).length > 0 && <Section key={c} title={t}><div className="grid gap-2 lg:grid-cols-2">{list(c).slice(0, 8).map((e) => <EntityRow key={e.id} e={e} extra={area(e)} />)}</div></Section>)}
    </Page>
  );
}
