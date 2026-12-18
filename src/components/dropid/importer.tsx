"use client";

import { Link2, Loader2 } from "lucide-react";
import { useState } from "react";
import { uid } from "@/lib/dropid/build";
import type { DropIdStore } from "@/lib/dropid/store";
import type { DjSet } from "@/lib/dropid/types";
import { Btn, Field, Panel } from "./shared";

export function ImportTab({ store, onOpenSet }: { store: DropIdStore; onOpenSet: (id: string) => void }) {
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [dj, setDj] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/dropid/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, text, dj, title }),
      });
      const data = (await res.json()) as { set?: Omit<DjSet, "id" | "createdAt">; error?: string };
      if (!res.ok || !data.set) throw new Error(data.error ?? `Erro ${res.status}`);
      const set: DjSet = { ...data.set, id: uid(), createdAt: Date.now() };
      store.saveSet(set);
      setUrl("");
      setText("");
      setDj("");
      setTitle("");
      onOpenSet(set.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao importar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Panel className="space-y-3">
        <div className="flex items-center gap-2">
          <Link2 className="size-4 text-lime-300" />
          <h2 className="font-semibold">Importar um set</h2>
        </div>
        <p className="text-sm text-white/55">
          Cole o link de um set. Lemos a descrição e os comentários, achamos todo “12:30 Artista - Título” e montamos o tracklist.
          Comentários com mais likes contam como mais votos.
        </p>
        <Field placeholder="https://youtube.com/watch?v=…  ou  https://mixcloud.com/…" value={url} onChange={(e) => setUrl(e.target.value)} />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder={"Opcional (obrigatório p/ SoundCloud): cole a descrição/comentários\n\n0:00 Artista - Faixa\n4:35 Outro Artista - Outra Faixa [Label]\no de 12:10 é ID - ID"}
          className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white placeholder:text-white/30 focus:border-lime-400/60 focus:outline-none"
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <Field placeholder="DJ (opcional — tentamos adivinhar)" value={dj} onChange={(e) => setDj(e.target.value)} />
          <Field placeholder="Nome do set (opcional)" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <Btn variant="primary" onClick={run} disabled={busy || (!url.trim() && !text.trim())} className="w-full">
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          {busy ? "Lendo comentários…" : "Montar tracklist"}
        </Btn>
      </Panel>

      <Panel className="text-sm text-white/55">
        <p className="mb-1 font-medium text-white/80">Fontes suportadas</p>
        <ul className="list-inside list-disc space-y-1">
          <li><b>YouTube</b> — descrição + até 300 comentários (precisa de <code>YOUTUBE_API_KEY</code> no servidor; sem ela, cole o texto).</li>
          <li><b>Mixcloud</b> — tracklist oficial do upload, pela API pública.</li>
          <li><b>SoundCloud / qualquer outro</b> — cole a descrição e os comentários.</li>
        </ul>
      </Panel>
    </div>
  );
}
