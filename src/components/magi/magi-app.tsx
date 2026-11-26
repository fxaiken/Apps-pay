"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Clapperboard,
  Dices,
  Download,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { RemoteJob, ServerStatus, StoredJob } from "@/lib/magi-types";

const STORAGE_KEY = "magi2.jobs.v1";
const POLL_MS = 5000;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

const EXAMPLES = [
  "Uma raposa vermelha correndo na neve ao amanhecer, câmera lenta, luz dourada",
  "Ondas quebrando em uma praia tropical vista de cima por um drone",
  "Uma mulher tocando violão em um café chuvoso à noite, som ambiente de chuva",
];

function loadJobs(): StoredJob[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredJob[]) : [];
  } catch {
    return [];
  }
}

function saveJobs(jobs: StoredJob[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs.slice(0, 50)));
  } catch {
    /* storage indisponível: o histórico só fica na memória */
  }
}

function fromRemote(remote: RemoteJob, prev?: StoredJob): StoredJob {
  return {
    id: remote.id,
    prompt: remote.prompt,
    seed: remote.seed,
    status: remote.status,
    createdAt: remote.created_at * 1000,
    startedAt: remote.started_at ? remote.started_at * 1000 : null,
    finishedAt: remote.finished_at ? remote.finished_at * 1000 : null,
    error: remote.error,
    hasImage: prev?.hasImage ?? false,
    position: remote.position,
  };
}

function formatDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}min ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
}

const isActive = (job: StoredJob) => job.status === "queued" || job.status === "running";

export function MagiApp() {
  const [tab, setTab] = useState<"create" | "gallery">("create");
  const [jobs, setJobs] = useState<StoredJob[]>(loadJobs);
  const hydrated = true;
  const [server, setServer] = useState<ServerStatus | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json() as Promise<ServerStatus>)
      .then(setServer)
      .catch(() => setServer({ configured: false, online: false }));
  }, []);

  useEffect(() => {
    if (hydrated) saveJobs(jobs);
  }, [jobs, hydrated]);

  const activeIds = useMemo(() => jobs.filter(isActive).map((j) => j.id).join(","), [jobs]);

  useEffect(() => {
    if (!activeIds) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(async () => {
      for (const id of activeIds.split(",")) {
        try {
          const res = await fetch(`/api/jobs/${id}`, { cache: "no-store" });
          if (res.status === 404) {
            setJobs((list) =>
              list.map((j) =>
                j.id === id ? { ...j, status: "failed", error: "Job perdido (servidor reiniciou?)" } : j,
              ),
            );
            continue;
          }
          if (!res.ok) continue;
          const remote = (await res.json()) as RemoteJob;
          setJobs((list) => list.map((j) => (j.id === id ? fromRemote(remote, j) : j)));
        } catch {
          /* rede instável: tenta de novo no próximo ciclo */
        }
      }
    }, POLL_MS);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [activeIds]);

  const addJob = useCallback((job: StoredJob) => {
    setJobs((list) => [job, ...list]);
  }, []);

  const removeJob = useCallback((id: string) => {
    setJobs((list) => list.filter((j) => j.id !== id));
  }, []);

  const latest = jobs[0];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background text-foreground">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border/60 bg-background/80 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
            <Clapperboard className="size-4" />
          </span>
          <div className="leading-tight">
            <h1 className="text-base font-semibold">MAGI-2</h1>
            <p className="text-[11px] text-muted-foreground">Vídeo + áudio com IA</p>
          </div>
        </div>
        <ServerBadge status={server} />
      </header>

      <main className="flex-1 px-4 pb-28 pt-4">
        {tab === "create" ? (
          <CreateView
            server={server}
            onCreated={addJob}
            latest={latest}
            now={now}
            onOpenGallery={() => setTab("gallery")}
          />
        ) : (
          <GalleryView jobs={jobs} now={now} onRemove={removeJob} hydrated={hydrated} />
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-md border-t border-border/60 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <TabButton active={tab === "create"} onClick={() => setTab("create")} icon={<Sparkles />} label="Criar" />
        <TabButton
          active={tab === "gallery"}
          onClick={() => setTab("gallery")}
          icon={<LayoutGrid />}
          label="Galeria"
          badge={jobs.filter(isActive).length || undefined}
        />
      </nav>
    </div>
  );
}

function ServerBadge({ status }: { status: ServerStatus | null }) {
  const [label, tone] = !status
    ? ["…", "bg-muted text-muted-foreground"]
    : !status.configured
      ? ["Sem servidor", "bg-amber-500/15 text-amber-500"]
      : status.online
        ? [`Online${status.queue ? ` · fila ${status.queue}` : ""}`, "bg-emerald-500/15 text-emerald-500"]
        : ["Offline", "bg-red-500/15 text-red-500"];
  return (
    <span className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium", tone)}>
      <span className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

function TabButton(props: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        "relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors [&_svg]:size-5",
        props.active ? "text-foreground" : "text-muted-foreground",
      )}
    >
      {props.icon}
      {props.label}
      {props.badge ? (
        <span className="absolute right-[calc(50%-1.4rem)] top-1.5 grid min-w-4 place-items-center rounded-full bg-fuchsia-500 px-1 text-[10px] text-white">
          {props.badge}
        </span>
      ) : null}
    </button>
  );
}

function CreateView(props: {
  server: ServerStatus | null;
  onCreated: (job: StoredJob) => void;
  latest?: StoredJob;
  now: number;
  onOpenGallery: () => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [seed, setSeed] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const preview = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const pickImage = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError("Use uma imagem PNG, JPEG ou WebP.");
    if (file.size > MAX_IMAGE_BYTES) return setError("A imagem passa de 15 MB.");
    setImage(file);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!prompt.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("prompt", prompt.trim());
      if (seed) form.set("seed", seed);
      if (image) form.set("image", image);
      const res = await fetch("/api/jobs", { method: "POST", body: form });
      const data = (await res.json()) as RemoteJob & { error?: string; detail?: string };
      if (!res.ok) throw new Error(data.error ?? data.detail ?? `Erro ${res.status}`);
      props.onCreated(fromRemote(data, { hasImage: Boolean(image) } as StoredJob));
      setPrompt("");
      setImage(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao enviar.");
    } finally {
      setSubmitting(false);
    }
  };

  const disabled = !prompt.trim() || submitting || props.server?.configured === false;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {props.server && !props.server.configured ? (
        <div className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
          <p>
            O MAGI-2 precisa de 8 GPUs H100 e não roda no celular. Suba o <code>server/magi_server.py</code> numa
            máquina com GPU e defina <code>MAGI_API_URL</code> neste app.
          </p>
        </div>
      ) : null}

      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">Descreva o vídeo</span>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          maxLength={2000}
          rows={5}
          placeholder="Ex.: um gato astronauta flutuando numa estação espacial, som de motores ao fundo"
          className="w-full resize-none rounded-xl border border-input bg-card p-3 text-base outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30"
        />
        <span className="self-end text-[11px] text-muted-foreground">{prompt.length}/2000</span>
      </label>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setPrompt(ex)}
            className="shrink-0 rounded-full border border-border bg-secondary px-3 py-1.5 text-xs text-secondary-foreground"
          >
            {ex.length > 38 ? `${ex.slice(0, 38)}…` : ex}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">
          Primeiro quadro <span className="font-normal text-muted-foreground">(opcional)</span>
        </span>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            pickImage(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {preview ? (
          <div className="relative w-28 overflow-hidden rounded-xl border border-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Imagem inicial" className="aspect-[9/16] w-full object-cover" />
            <button
              type="button"
              onClick={() => setImage(null)}
              aria-label="Remover imagem"
              className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-black/70 text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border py-5 text-sm text-muted-foreground"
          >
            <ImagePlus className="size-5" />
            Animar uma foto
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <label className="flex flex-1 items-center gap-2 rounded-xl border border-input bg-card px-3">
          <span className="text-xs text-muted-foreground">Seed</span>
          <input
            inputMode="numeric"
            value={seed}
            onChange={(e) => setSeed(e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder="aleatória"
            className="h-11 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </label>
        <button
          type="button"
          aria-label="Seed aleatória"
          onClick={() => setSeed(String(Math.floor(Math.random() * 2 ** 31)))}
          className="grid size-11 place-items-center rounded-xl border border-input bg-card"
        >
          <Dices className="size-5" />
        </button>
      </div>

      <p className="text-[11px] text-muted-foreground">10 segundos · vertical 9:16 · 1080p com áudio sincronizado</p>

      {error ? <p className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive">{error}</p> : null}

      <button
        type="submit"
        disabled={disabled}
        className="flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 text-base font-semibold text-white shadow-lg shadow-fuchsia-500/20 transition-opacity disabled:opacity-40"
      >
        {submitting ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" />}
        {submitting ? "Enviando…" : "Gerar vídeo"}
      </button>

      {props.latest ? (
        <section className="flex flex-col gap-2 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">Último pedido</h2>
            <button type="button" onClick={props.onOpenGallery} className="text-xs text-muted-foreground underline">
              Ver galeria
            </button>
          </div>
          <JobCard job={props.latest} now={props.now} />
        </section>
      ) : null}
    </form>
  );
}

function GalleryView(props: {
  jobs: StoredJob[];
  now: number;
  onRemove: (id: string) => void;
  hydrated: boolean;
}) {
  if (!props.hydrated) return null;
  if (props.jobs.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 pt-24 text-center text-muted-foreground">
        <LayoutGrid className="size-10" />
        <p className="text-sm">Seus vídeos aparecem aqui.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {props.jobs.map((job) => (
        <JobCard key={job.id} job={job} now={props.now} onRemove={() => props.onRemove(job.id)} />
      ))}
    </div>
  );
}

function JobCard({ job, now, onRemove }: { job: StoredJob; now: number; onRemove?: () => void }) {
  const videoUrl = `/api/jobs/${job.id}/video`;
  const elapsed = job.startedAt ? (job.finishedAt ?? now) - job.startedAt : 0;

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card">
      {job.status === "done" ? (
        <video src={videoUrl} controls playsInline preload="metadata" className="aspect-[9/16] w-full bg-black" />
      ) : (
        <div className="relative grid aspect-[9/16] w-full place-items-center bg-gradient-to-br from-violet-950 via-zinc-950 to-fuchsia-950">
          {job.status === "failed" ? (
            <div className="flex flex-col items-center gap-2 px-6 text-center">
              <AlertTriangle className="size-8 text-red-400" />
              <p className="text-sm font-medium text-white">Falhou</p>
              {job.error ? <p className="line-clamp-4 text-xs text-white/60">{job.error}</p> : null}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 text-white">
              <Loader2 className="size-9 animate-spin text-fuchsia-300" />
              <p className="text-sm font-medium">
                {job.status === "queued"
                  ? `Na fila${job.position ? ` · posição ${job.position}` : ""}`
                  : "Gerando vídeo e áudio…"}
              </p>
              {job.status === "running" ? (
                <p className="font-mono text-xs text-white/60">{formatDuration(elapsed)}</p>
              ) : null}
            </div>
          )}
        </div>
      )}
      <div className="flex items-start gap-3 p-3">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm">{job.prompt}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {new Date(job.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · seed{" "}
            {job.seed}
            {job.hasImage ? " · imagem→vídeo" : ""}
            {job.status === "done" && elapsed ? ` · ${formatDuration(elapsed)}` : ""}
          </p>
        </div>
        {job.status === "done" ? (
          <a
            href={videoUrl}
            download={`magi2-${job.id}.mp4`}
            aria-label="Baixar vídeo"
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary"
          >
            <Download className="size-4" />
          </a>
        ) : null}
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remover do histórico"
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground"
          >
            <Trash2 className="size-4" />
          </button>
        ) : null}
      </div>
    </article>
  );
}
