"use client";

import { Loader2, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { DropIdStore } from "@/lib/dropid/store";
import { Btn, Field, Panel } from "./shared";

interface Msg {
  role: "user" | "assistant";
  content: string;
  sources?: { url: string; title: string }[];
}

const EXAMPLES = ["Qual a faixa em 19:30 do Sunset Session?", "Algum ID dos meus sets já foi lançado?", "Me indica 5 faixas parecidas com o meu crate"];

export function AskTab({ store }: { store: DropIdStore }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(question: string) {
    if (!question.trim() || busy) return;
    const history = msgs.map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: "user", content: question }]);
    setInput("");
    setBusy(true);
    // Só o essencial dos sets vai para a IA: tempo + faixa mais votada.
    const sets = store.sets.map((s) => ({
      dj: s.dj,
      title: s.title,
      venue: s.venue,
      date: s.date,
      url: s.url,
      tracklist: s.slots.map((x) => ({ at: x.at, ids: x.candidates.slice(0, 3).map((c) => `${c.track.artist} - ${c.track.title} (${Math.round(c.votes)} votos)`) })),
    }));
    const crate = store.crate.map((c) => `${c.track.artist} - ${c.track.title}`);
    try {
      const res = await fetch("/api/dropid/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, sets: { sets, crate }, history }),
      });
      const data = (await res.json()) as { text?: string; sources?: Msg["sources"]; error?: string };
      setMsgs((m) => [...m, { role: "assistant", content: data.text || data.error || "Sem resposta.", sources: data.sources }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Falha de conexão." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Panel className="space-y-1">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-lime-300" />
          <h2 className="font-semibold">Pergunte ao DropID</h2>
        </div>
        <p className="text-sm text-white/55">Ache o ID de um momento do set, descubra se um ID não lançado já saiu ou peça recomendações. A IA lê seus sets e pesquisa na web.</p>
      </Panel>

      {msgs.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((e) => (
            <button key={e} type="button" onClick={() => send(e)} className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/70 hover:text-white">
              {e}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <p key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-lime-400 px-3 py-2 text-sm text-black">
              {m.content}
            </p>
          ) : (
            <div key={i} className="max-w-[95%] rounded-2xl rounded-bl-sm border border-white/10 bg-white/[0.03] px-3 py-2 text-sm">
              <div className="prose-ideas max-w-none leading-relaxed [&_a]:text-lime-300 [&_a]:underline">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
              </div>
              {!!m.sources?.length && (
                <div className="mt-2 flex flex-wrap gap-1.5 border-t border-white/5 pt-2">
                  {m.sources.slice(0, 6).map((s) => (
                    <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="max-w-[14rem] truncate rounded bg-white/5 px-2 py-0.5 text-[11px] text-white/55 hover:text-white">
                      {s.title}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ),
        )}
        {busy && (
          <p className="flex items-center gap-2 text-sm text-white/50">
            <Loader2 className="size-4 animate-spin" /> Procurando…
          </p>
        )}
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <Field placeholder="Ex.: qual a faixa em 41:20 do set da Lua Maré?" value={input} onChange={(e) => setInput(e.target.value)} />
        <Btn type="submit" variant="primary" disabled={busy || !input.trim()} aria-label="Enviar">
          <Send className="size-4" />
        </Btn>
      </form>
    </div>
  );
}
