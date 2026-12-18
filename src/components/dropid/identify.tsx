"use client";

import { Disc3, Mic, Radio, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { addCandidate, sortCandidates, uid } from "@/lib/dropid/build";
import { formatTime, trackKey } from "@/lib/dropid/parse";
import { captureClip, closeMic, identify, keepAwake, openMic } from "@/lib/dropid/recorder";
import { POINTS, type DropIdStore } from "@/lib/dropid/store";
import type { DjSet, Track } from "@/lib/dropid/types";
import { cn } from "@/lib/utils";
import { IdBase } from "./id-base";
import { Btn, CrateButton, Field, Panel, Pill, TrackLinks, TrackName } from "./shared";

const CLIP_MS = 10_000;

type Quick = { state: "idle" } | { state: "listening" } | { state: "done"; track: Track | null; demo?: boolean; fromBucket?: boolean } | { state: "error"; message: string };

export function IdentifyTab({ store, onOpenSet }: { store: DropIdStore; onOpenSet: (id: string) => void }) {
  const [quick, setQuick] = useState<Quick>({ state: "idle" });
  const [session, setSession] = useState<DjSet | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [interval, setIntervalSec] = useState(90);
  const [dj, setDj] = useState("");
  const [venue, setVenue] = useState("");
  const [status, setStatus] = useState("");
  const stop = useRef<(() => void) | null>(null);

  const saved = new Set(store.crate.map((c) => trackKey(c.track)));
  const recording = session !== null;

  useEffect(() => () => stop.current?.(), []);

  async function quickId() {
    setQuick({ state: "listening" });
    let stream: MediaStream | null = null;
    try {
      stream = await openMic();
      const blob = await captureClip(stream, CLIP_MS);
      closeMic(stream);
      const r = await identify(blob);
      if (r.error) setQuick({ state: "error", message: r.error });
      else setQuick({ state: "done", track: r.match, demo: r.demo, fromBucket: r.fromBucket });
    } catch (e) {
      closeMic(stream);
      setQuick({ state: "error", message: e instanceof Error ? e.message : "Não consegui usar o microfone." });
    }
  }

  /**
   * Modo set inteiro: um único acesso ao microfone; a cada `interval` segundos
   * grava 10 s e identifica. Cada acerto vira um slot com o tempo desde o início.
   * O mesmo truque do original — gravar uma amostra a cada intervalo, não o set todo.
   */
  async function startSession() {
    let stream: MediaStream;
    try {
      stream = await openMic();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Sem acesso ao microfone.");
      return;
    }
    const release = await keepAwake();
    const started = Date.now();
    let alive = true;
    let current: DjSet = {
      id: uid(),
      dj: dj.trim() || "DJ desconhecido",
      title: venue.trim() ? `Ao vivo · ${venue.trim()}` : `Gravado em ${new Date().toLocaleDateString("pt-BR")}`,
      venue: venue.trim() || undefined,
      date: new Date().toISOString().slice(0, 10),
      platform: "gravacao",
      slots: [],
      createdAt: started,
    };
    setSession(current);
    setElapsed(0);
    const tick = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    let lastKey = "";

    stop.current = () => {
      alive = false;
      window.clearInterval(tick);
      closeMic(stream);
      release?.();
      stop.current = null;
    };

    while (alive) {
      const at = Math.floor((Date.now() - started) / 1000);
      setStatus("Ouvindo…");
      try {
        const r = await identify(await captureClip(stream, CLIP_MS));
        if (!alive) break;
        if (r.match && trackKey(r.match) !== lastKey) {
          lastKey = trackKey(r.match);
          const slot = { id: uid(), at, candidates: [] };
          addCandidate(slot, r.match, "audio", 1);
          current = { ...current, slots: [...current.slots, sortCandidates(slot)], durationSec: at };
          setSession(current);
          setStatus(`Achei: ${r.match.artist} – ${r.match.title}`);
        } else {
          setStatus(r.error ?? (r.match ? "Mesma faixa ainda." : "Nada reconhecido neste trecho (pode ser um ID)."));
        }
      } catch {
        setStatus("Falha num trecho; tentando de novo.");
      }
      const wait = Math.max(5, interval - CLIP_MS / 1000) * 1000;
      for (let t = 0; t < wait && alive; t += 500) await new Promise((r) => setTimeout(r, 500));
    }
  }

  function finishSession() {
    stop.current?.();
    if (session) {
      const final = { ...session, durationSec: elapsed };
      if (final.slots.length) {
        store.saveSet(final, POINTS.recordSet);
        onOpenSet(final.id);
      }
    }
    setSession(null);
    setStatus("");
  }

  return (
    <div className="space-y-4">
      <Panel className="flex flex-col items-center gap-5 py-10 text-center">
        <button
          type="button"
          onClick={quickId}
          disabled={quick.state === "listening" || recording}
          aria-label="Identificar faixa"
          className={cn(
            "relative grid size-40 place-items-center rounded-full bg-lime-400 text-black shadow-[0_0_60px_-10px] shadow-lime-400/60 transition active:scale-95 disabled:opacity-50",
            quick.state === "listening" && "animate-pulse",
          )}
        >
          {quick.state === "listening" && <span className="absolute inset-0 animate-ping rounded-full bg-lime-400/30" />}
          <Disc3 className={cn("size-16", quick.state === "listening" && "animate-spin [animation-duration:3s]")} />
        </button>
        <div>
          <p className="text-lg font-semibold">{quick.state === "listening" ? "Ouvindo o som ambiente…" : "Toque para identificar"}</p>
          <p className="text-sm text-white/50">10 segundos de áudio · funciona com IDs que já estão na base</p>
        </div>

        {quick.state === "done" && (
          <div className="w-full max-w-sm rounded-xl border border-white/10 bg-black/40 p-3 text-left">
            {quick.track ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <TrackName track={quick.track} className="flex-1" />
                  <CrateButton saved={saved.has(trackKey(quick.track))} onClick={() => store.toggleCrate(quick.track!)} />
                </div>
                {quick.fromBucket && <Pill tone="warn">ID não lançado · da sua base</Pill>}
                <TrackLinks track={quick.track} />
              </div>
            ) : (
              <p className="text-sm text-white/70">
                Não reconhecido. Pode ser um <b>ID não lançado</b> — grave o set inteiro ou pergunte à comunidade na aba Sets.
              </p>
            )}
            {quick.demo && <p className="mt-2 text-xs text-amber-300/80">Modo demonstração: faixa fictícia. Configure o ACRCloud (ou AUDD_API_TOKEN) para reconhecer de verdade.</p>}
          </div>
        )}
        {quick.state === "error" && <p className="text-sm text-red-300">{quick.message}</p>}
      </Panel>

      <Panel className="space-y-3">
        <div className="flex items-center gap-2">
          <Radio className="size-4 text-lime-300" />
          <h2 className="font-semibold">Gravar o set inteiro</h2>
          {recording && <Pill tone="accent">● AO VIVO {formatTime(elapsed)}</Pill>}
        </div>
        <p className="text-sm text-white/55">
          Deixe o celular no bolso: a cada intervalo gravamos 10 s, identificamos e, no fim, você tem o tracklist com os tempos.
          Mantenha esta aba aberta e a tela ligada.
        </p>

        {!recording ? (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              <Field placeholder="DJ (opcional)" value={dj} onChange={(e) => setDj(e.target.value)} />
              <Field placeholder="Evento / clube (opcional)" value={venue} onChange={(e) => setVenue(e.target.value)} />
            </div>
            <label className="flex items-center gap-3 text-sm text-white/70">
              Amostra a cada
              <select
                value={interval}
                onChange={(e) => setIntervalSec(Number(e.target.value))}
                className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white"
              >
                {[45, 60, 90, 120, 180].map((s) => (
                  <option key={s} value={s}>
                    {s < 60 ? `${s} s` : `${s / 60} min`}
                  </option>
                ))}
              </select>
              <span className="text-white/40">(menos = mais preciso, mais consultas)</span>
            </label>
            <Btn variant="primary" onClick={startSession} disabled={quick.state === "listening"}>
              <Mic className="size-4" /> Começar a gravar
            </Btn>
          </>
        ) : (
          <>
            <p className="text-sm text-lime-200/80">{status}</p>
            <ol className="divide-y divide-white/5">
              {session.slots.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-2">
                  <span className="w-14 font-mono text-xs text-white/50">{formatTime(s.at)}</span>
                  <TrackName track={s.candidates[0].track} className="flex-1" />
                </li>
              ))}
              {!session.slots.length && <li className="py-2 text-sm text-white/40">Nenhuma faixa ainda…</li>}
            </ol>
            <Btn variant="outline" onClick={finishSession}>
              <Square className="size-4" /> Parar e salvar
            </Btn>
          </>
        )}
        {!recording && status && <p className="text-sm text-red-300">{status}</p>}
      </Panel>

      <IdBase />
    </div>
  );
}
