"use client";

import { Database, Loader2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { toWavChunks } from "@/lib/dropid/wav";
import { Btn, Field, Panel, Pill } from "./shared";

/** 8 kHz mono = 16 KB/s → 230 s ≈ 3,7 MB por parte (abaixo do limite de 4,5 MB da Vercel). */
const RATE = 8000;
const CHUNK_SEC = 230;

interface Status {
  recognition: "acrcloud" | "audd" | "demo";
  bucket: boolean;
}

const LABEL: Record<Status["recognition"], string> = {
  acrcloud: "ACRCloud",
  audd: "AudD",
  demo: "demonstração",
};

/**
 * Base própria de IDs não lançados. Você sobe o áudio de uma faixa (promo,
 * rip do set, demo que o DJ mandou), ela vai para o bucket do ACRCloud e, a
 * partir daí, o botão Identificar reconhece essa faixa tocando em qualquer set.
 */
export function IdBase() {
  const [status, setStatus] = useState<Status | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [artist, setArtist] = useState("");
  const [title, setTitle] = useState("");
  const [label, setLabel] = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/dropid/bucket")
      .then((r) => r.json() as Promise<Status>)
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  async function upload() {
    if (!file || !artist.trim() || !title.trim()) return;
    setMessage(null);
    try {
      setProgress("Convertendo o áudio…");
      const parts = await toWavChunks(file, RATE, CHUNK_SEC);
      for (let i = 0; i < parts.length; i++) {
        setProgress(`Enviando parte ${i + 1} de ${parts.length}…`);
        const form = new FormData();
        form.set("file", parts[i], "id.wav");
        form.set("artist", artist);
        form.set("title", title);
        form.set("label", label);
        if (parts.length > 1) form.set("part", String(i + 1));
        const res = await fetch("/api/dropid/bucket", { method: "POST", body: form });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok) throw new Error(data.error ?? `Erro ${res.status}`);
      }
      setMessage({ ok: true, text: `“${artist} – ${title}” entrou na base. O ACRCloud leva alguns minutos para indexar.` });
      setFile(null);
      setArtist("");
      setTitle("");
      setLabel("");
    } catch (e) {
      setMessage({
        ok: false,
        text: e instanceof Error ? (e.name === "EncodingError" ? "O navegador não conseguiu ler esse arquivo. Tente MP3 ou WAV." : e.message) : "Falha no envio.",
      });
    } finally {
      setProgress(null);
    }
  }

  return (
    <Panel className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Database className="size-4 text-lime-300" />
        <h2 className="font-semibold">Base de IDs não lançados</h2>
        {status && <Pill tone={status.recognition === "demo" ? "warn" : "accent"}>reconhecimento: {LABEL[status.recognition]}</Pill>}
      </div>
      <p className="text-sm text-white/55">
        Suba o áudio de uma faixa que ainda não saiu (promo, demo, trecho gravado). Ela vai para o seu bucket no ACRCloud e o botão
        Identificar passa a reconhecê-la em qualquer set.
      </p>

      {status && !status.bucket ? (
        <p className="rounded-xl bg-amber-400/10 p-3 text-sm text-amber-200/90">
          Para ativar, configure no servidor <code>ACR_HOST</code>, <code>ACR_ACCESS_KEY</code>, <code>ACR_ACCESS_SECRET</code>,{" "}
          <code>ACR_BUCKET_ID</code> e <code>ACR_CONSOLE_TOKEN</code>. O passo a passo está em <code>docs/DROPID.md</code>.
        </p>
      ) : (
        <>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/15 px-3 py-3 text-sm text-white/70 hover:border-white/30">
            <Upload className="size-4" />
            <span className="truncate">{file ? file.name : "Escolher arquivo de áudio (MP3, WAV, M4A…)"}</span>
            <input type="file" accept="audio/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <div className="grid gap-2 sm:grid-cols-3">
            <Field placeholder="Artista" value={artist} onChange={(e) => setArtist(e.target.value)} />
            <Field placeholder="Título (ou “ID”)" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Field placeholder="Label (opcional)" value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
          <Btn variant="primary" onClick={upload} disabled={!!progress || !file || !artist.trim() || !title.trim() || !status?.bucket}>
            {progress ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
            {progress ?? "Adicionar à base"}
          </Btn>
          <p className="text-xs text-white/40">
            Só suba faixas que você tem direito de usar (suas, ou que o artista mandou). Faixas longas são enviadas em partes de ~4 min.
          </p>
        </>
      )}
      {message && <p className={message.ok ? "text-sm text-lime-300" : "text-sm text-red-300"}>{message.text}</p>}
    </Panel>
  );
}
