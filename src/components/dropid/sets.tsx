"use client";

import { ArrowLeft, ChevronUp, Copy, Download, ListMusic, Play, Search, Trash2, UserCheck, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { coverage, isUntimed } from "@/lib/dropid/build";
import { download, setToText, timestampUrl } from "@/lib/dropid/links";
import { formatTime, parseTime, parseTrackText, trackKey } from "@/lib/dropid/parse";
import type { DropIdStore } from "@/lib/dropid/store";
import type { DjSet, Slot } from "@/lib/dropid/types";
import { cn } from "@/lib/utils";
import { Btn, CrateButton, Empty, Field, Panel, Pill, TrackLinks, TrackName } from "./shared";

const PLATFORM: Record<NonNullable<DjSet["platform"]>, string> = {
  youtube: "YouTube",
  soundcloud: "SoundCloud",
  mixcloud: "Mixcloud",
  gravacao: "Gravado ao vivo",
  manual: "Manual",
};

export function SetsTab({ store, openId, onOpen }: { store: DropIdStore; openId: string | null; onOpen: (id: string | null) => void }) {
  const [query, setQuery] = useState("");
  const [onlyFollowing, setOnlyFollowing] = useState(false);
  const open = store.sets.find((s) => s.id === openId);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return store.sets.filter((s) => {
      if (onlyFollowing && !store.profile.following.includes(s.dj)) return false;
      if (!q) return true;
      const hay = [s.dj, s.title, s.venue, ...s.slots.flatMap((x) => x.candidates.map((c) => `${c.track.artist} ${c.track.title}`))]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [store.sets, store.profile.following, query, onlyFollowing]);

  if (open) return <SetDetail set={open} store={store} onBack={() => onOpen(null)} />;

  const djs = [...new Set(store.sets.map((s) => s.dj))];

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/35" />
        <Field className="pl-9" placeholder="Buscar DJ, set, evento ou faixa…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {djs.length > 0 && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <button
            type="button"
            onClick={() => setOnlyFollowing((v) => !v)}
            className={cn("shrink-0 rounded-full border px-3 py-1 text-xs", onlyFollowing ? "border-lime-400 bg-lime-400 text-black" : "border-white/15 text-white/70")}
          >
            Só quem eu sigo
          </button>
          {djs.map((d) => {
            const following = store.profile.following.includes(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => store.toggleFollow(d)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs",
                  following ? "border-lime-400/50 text-lime-300" : "border-white/15 text-white/70 hover:text-white",
                )}
                title={following ? `Deixar de seguir ${d}` : `Seguir ${d}`}
              >
                {following ? <UserCheck className="size-3" /> : <UserPlus className="size-3" />} {d}
              </button>
            );
          })}
        </div>
      )}

      {list.length === 0 ? (
        <Empty icon={<ListMusic className="size-10" />} title="Nenhum set aqui">
          Grave um set na aba Identificar ou importe um link do YouTube/Mixcloud.
        </Empty>
      ) : (
        <ul className="space-y-2">
          {list.map((s) => {
            const ids = s.slots.filter((x) => x.candidates[0]?.track.unreleased).length;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => onOpen(s.id)}
                  className="w-full rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left transition hover:border-white/25"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-wide text-lime-300">{s.dj}</p>
                      <p className="truncate font-semibold">{s.title}</p>
                      <p className="truncate text-sm text-white/45">{[s.venue, s.date && new Date(s.date).toLocaleDateString("pt-BR")].filter(Boolean).join(" · ")}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-lg font-semibold tabular-nums">{coverage(s.slots)}%</p>
                      <p className="text-[11px] text-white/40">identificado</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Pill>{s.slots.length} faixas</Pill>
                    {ids > 0 && <Pill tone="warn">{ids} ID{ids > 1 ? "s" : ""} em aberto</Pill>}
                    {s.platform && <Pill>{PLATFORM[s.platform]}</Pill>}
                    {s.demo && <Pill>exemplo</Pill>}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function SetDetail({ set, store, onBack }: { set: DjSet; store: DropIdStore; onBack: () => void }) {
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  const saved = new Set(store.crate.map((c) => trackKey(c.track)));
  const following = store.profile.following.includes(set.dj);
  const hasTimes = !isUntimed(set.slots);

  async function copy() {
    await navigator.clipboard.writeText(setToText(set));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="space-y-4">
      <Btn onClick={onBack} className="-ml-2">
        <ArrowLeft className="size-4" /> Sets
      </Btn>

      <Panel className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-lime-300">{set.dj}</p>
            <h2 className="text-xl font-semibold">{set.title}</h2>
            <p className="text-sm text-white/50">
              {[set.venue, set.date && new Date(set.date).toLocaleDateString("pt-BR"), set.durationSec && formatTime(set.durationSec)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <Btn variant="outline" onClick={() => store.toggleFollow(set.dj)} className="shrink-0">
            {following ? <UserCheck className="size-4" /> : <UserPlus className="size-4" />}
            {following ? "Seguindo" : "Seguir"}
          </Btn>
        </div>
        <div className="flex flex-wrap gap-2">
          {set.url && (
            <a href={set.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-sm hover:bg-white/15">
              <Play className="size-4" /> Ouvir set
            </a>
          )}
          <Btn variant="outline" onClick={copy}>
            <Copy className="size-4" /> {copied ? "Copiado!" : "Copiar tracklist"}
          </Btn>
          <Btn variant="outline" onClick={() => download(`${set.dj} - ${set.title}.txt`, setToText(set))}>
            <Download className="size-4" /> .txt
          </Btn>
          <Btn
            variant="ghost"
            className="text-red-300 hover:bg-red-500/10"
            onClick={() => {
              if (confirm("Apagar este set?")) {
                store.deleteSet(set.id);
                onBack();
              }
            }}
          >
            <Trash2 className="size-4" />
          </Btn>
        </div>
      </Panel>

      <ol className="space-y-2">
        {set.slots.map((slot, i) => (
          <SlotRow key={slot.id} n={i + 1} slot={slot} set={set} store={store} saved={saved} showTime={hasTimes} />
        ))}
      </ol>

      {adding ? (
        <AddIdForm
          onCancel={() => setAdding(false)}
          onAdd={(at, text) => {
            const t = parseTrackText(text);
            if (!t) return "Use o formato “Artista - Título”.";
            store.addId(set.id, at, t);
            setAdding(false);
            return null;
          }}
        />
      ) : (
        <Btn variant="outline" className="w-full" onClick={() => setAdding(true)}>
          Sugerir um ID (+10 pontos)
        </Btn>
      )}
    </div>
  );
}

function SlotRow({ n, slot, set, store, saved, showTime }: { n: number; slot: Slot; set: DjSet; store: DropIdStore; saved: Set<string>; showTime: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const top = slot.candidates[0];
  if (!top) return null;
  const others = slot.candidates.slice(1);
  const at = timestampUrl(set, slot.at);
  const unknown = top.track.unreleased && top.track.title === "ID";

  return (
    <li className={cn("rounded-2xl border p-3", unknown ? "border-amber-400/20 bg-amber-400/[0.03]" : "border-white/10 bg-white/[0.03]")}>
      <div className="flex items-center gap-3">
        <div className="w-12 shrink-0 text-center">
          {showTime ? (
            at && set.platform === "youtube" ? (
              <a href={at} target="_blank" rel="noreferrer" className="font-mono text-xs text-lime-300 hover:underline" title="Abrir neste momento">
                {formatTime(slot.at)}
              </a>
            ) : (
              <span className="font-mono text-xs text-white/50">{formatTime(slot.at)}</span>
            )
          ) : (
            <span className="font-mono text-xs text-white/40">{String(n).padStart(2, "0")}</span>
          )}
        </div>
        <TrackName track={top.track} className="flex-1" />
        {top.track.unreleased && <Pill tone="warn">{unknown ? "ID" : "não lançada"}</Pill>}
        <VoteBtn votes={top.votes} active={!!top.votedByMe} onClick={() => store.vote(set.id, slot.id, top.id)} />
        {!unknown && <CrateButton saved={saved.has(trackKey(top.track))} onClick={() => store.toggleCrate(top.track, set.id, slot.at)} />}
      </div>

      <div className="mt-1 pl-15">
        <button type="button" onClick={() => setExpanded((v) => !v)} className="text-xs text-white/45 hover:text-white">
          {expanded ? "fechar" : unknown ? "sugestões" : others.length ? `ouvir · +${others.length} sugest${others.length > 1 ? "ões" : "ão"}` : "ouvir"}
        </button>
      </div>

      {expanded && (
        <div className="mt-2 space-y-2 border-t border-white/5 pt-2 pl-15">
          <TrackLinks track={top.track} />
          {others.map((c) => (
            <div key={c.id} className="flex items-center gap-3">
              <TrackName track={c.track} className="flex-1 text-sm" />
              <span className="text-[11px] text-white/35">{c.author ?? c.source}</span>
              <VoteBtn votes={c.votes} active={!!c.votedByMe} onClick={() => store.vote(set.id, slot.id, c.id)} />
            </div>
          ))}
          {unknown && !others.length && <p className="text-xs text-white/45">Ninguém sabe ainda. Use “Sugerir um ID” abaixo com o tempo {formatTime(slot.at)}.</p>}
        </div>
      )}
    </li>
  );
}

function VoteBtn({ votes, active, onClick }: { votes: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={active ? "Tirar voto" : "Votar: este é o ID certo"}
      className={cn(
        "flex w-10 shrink-0 flex-col items-center rounded-lg py-0.5 text-xs tabular-nums transition",
        active ? "bg-lime-400/15 text-lime-300" : "text-white/50 hover:bg-white/10 hover:text-white",
      )}
    >
      <ChevronUp className="size-4" />
      {Math.round(votes)}
    </button>
  );
}

function AddIdForm({ onAdd, onCancel }: { onAdd: (at: number, text: string) => string | null; onCancel: () => void }) {
  const [time, setTime] = useState("");
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <Panel className="space-y-2">
      <p className="text-sm font-medium">Qual faixa toca em que momento?</p>
      <div className="flex gap-2">
        <Field className="w-28" placeholder="1:02:30" value={time} onChange={(e) => setTime(e.target.value)} />
        <Field placeholder="Artista - Título [Label]" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      {err && <p className="text-sm text-red-300">{err}</p>}
      <div className="flex gap-2">
        <Btn
          variant="primary"
          onClick={() => {
            const at = parseTime(time.includes(":") ? time : `${time}:00`);
            if (at === null) return setErr("Tempo inválido. Ex.: 45:20 ou 1:02:30.");
            setErr(onAdd(at, text));
          }}
        >
          Enviar ID
        </Btn>
        <Btn onClick={onCancel}>Cancelar</Btn>
      </div>
    </Panel>
  );
}
