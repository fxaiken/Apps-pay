"use client";
import { useApp } from "@/components/app-context";
import { Page, Section, Tag, useStatusLabel } from "@/components/ui";
export default function Sources() {
  const { L, ix } = useApp(); const lab = useStatusLabel(); const pubs = new Map<string, NonNullable<typeof ix>["data"]["sources"]>();
  for (const s of ix?.data.sources ?? []) pubs.set(s.publisher, [...(pubs.get(s.publisher) ?? []), s]);
  return (
    <Page title={L("Fontes e aviso", "Sources and notice", "Fuentes y aviso")}>
      <div className="max-w-2xl space-y-3 leading-relaxed">
        <p>{L("Projeto independente de fãs. Não tem ligação, patrocínio ou aprovação da Rockstar Games ou da Take-Two Interactive. As marcas pertencem aos respetivos donos.", "Independent fan project. It is not affiliated with, sponsored or approved by Rockstar Games or Take-Two Interactive. Trademarks belong to their owners.", "Proyecto independiente de fans. Sin relación, patrocinio ni aprobación de Rockstar Games o Take-Two Interactive. Las marcas pertenecen a sus dueños.")}</p>
        <p>{L("Tudo aqui trata de mecânicas de um jogo de ficção. Nada se aplica ao mundo real.", "Everything here covers the mechanics of a fictional game. None of it applies to the real world.", "Todo aquí trata de mecánicas de un juego de ficción. Nada se aplica al mundo real.")}</p>
        <p>{L("Os factos foram escritos por palavras próprias a partir das páginas abaixo. Quando as fontes não confirmam algo, a app diz “não confirmado”.", "Facts are written in our own words from the pages below. When sources do not confirm something, the app says “unconfirmed”.", "Los hechos están escritos con palabras propias a partir de las páginas de abajo. Si las fuentes no confirman algo, la app dice “no confirmado”.")}</p></div>
      <Section title={L("Estados", "Statuses", "Estados")}><div className="flex flex-wrap gap-2">{(["official", "gameplay", "community", "unconfirmed", "outdated"] as const).map((s) => <Tag key={s}>{lab(s)}</Tag>)}</div></Section>
      {ix && <Section title={`${ix.data.sources.length} ${L("páginas", "pages", "páginas")}`}><p className="mb-3 text-sm text-dim">{L("Dados recolhidos em", "Data collected on", "Datos recogidos el")} {ix.data.generatedAt} · {L("versão do jogo", "game version", "versión del juego")} {ix.data.gameVersion}</p>{[...pubs].sort((a, b) => b[1].length - a[1].length).map(([k, l]) => <details key={k} className="mb-2 rounded-2xl bg-s1 px-4"><summary className="flex min-h-14 cursor-pointer items-center justify-between font-medium">{k}<span className="text-sm text-dim">{l.length}</span></summary><ul className="pb-3">{l.map((s) => <li key={s.url}><a className="block min-h-10 py-1.5 text-pinkish hover:underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ul></details>)}</Section>}
    </Page>
  );
}
