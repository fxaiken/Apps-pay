"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BarChart3, Search, Upload } from "lucide-react";
import { InstallButton } from "@/components/pwa";
import { Button } from "@/components/ui/button";
import { analyzeProfile } from "@/lib/insta/analyze";
import type { Profile } from "@/lib/insta/types";
import { cn } from "@/lib/utils";
import { IdeasPanel } from "./ideas";
import { ComparePanel, ContentPanel, Overview, PostsPanel, TimesPanel } from "./panels";
import { Badge, compact } from "./ui";

const TABS = [
  { id: "overview", label: "Visão geral" },
  { id: "posts", label: "Publicações" },
  { id: "times", label: "Horários" },
  { id: "content", label: "Hashtags e legendas" },
  { id: "compare", label: "Comparar" },
  { id: "ideas", label: "Ideias com IA" },
] as const;
type Tab = (typeof TABS)[number]["id"];

async function loadProfile(username: string): Promise<{ profile: Profile; live: boolean }> {
  const res = await fetch(`/api/profile?username=${encodeURIComponent(username)}`);
  const data = (await res.json()) as { profile?: Profile; live?: boolean; error?: string };
  if (!res.ok || !data.profile) throw new Error(data.error ?? `Falha ao carregar @${username}`);
  return { profile: data.profile, live: Boolean(data.live) };
}

export function Dashboard() {
  const [username, setUsername] = useState("");
  const [competitors, setCompetitors] = useState("");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [live, setLive] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const analyzed = useMemo(() => profiles.map((profile) => ({ profile, a: analyzeProfile(profile) })), [profiles]);
  const main = analyzed[0];

  async function run(e?: React.FormEvent) {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const names = [username, ...competitors.split(/[\s,;]+/)].map((n) => n.trim()).filter((n, i) => i === 0 || n);
      const results = await Promise.allSettled(names.slice(0, 5).map(loadProfile));
      const ok = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      const failed = results.flatMap((r) => (r.status === "rejected" ? [String((r.reason as Error).message)] : []));
      if (!ok.length || results[0].status === "rejected") throw new Error(failed[0] ?? "Falha ao carregar.");
      setProfiles(ok.map((x) => x.profile));
      setLive(ok[0].live);
      if (failed.length) setError(failed.join(" · "));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setLoading(false);
    }
  }

  async function importFile(file: File) {
    try {
      const data = JSON.parse(await file.text()) as Profile;
      if (!Array.isArray(data.posts) || typeof data.username !== "string") throw new Error();
      setProfiles((prev) => [{ ...data, source: "import" }, ...prev.slice(1)]);
      setLive(false);
      setError(null);
    } catch {
      setError("Arquivo inválido. Use um JSON exportado por este analisador.");
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <BarChart3 className="size-5" />
        </div>
        <div>
          <h1 className="text-xl font-semibold">Analisador de Perfis</h1>
          <p className="text-sm text-muted-foreground">Métricas, melhores horários, downloads e ideias para crescer o alcance</p>
        </div>
        <span className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {live !== null && <Badge tone={live ? "good" : "warn"}>{live ? "Dados reais (Instagram API)" : "Modo demonstração"}</Badge>}
          {live !== true && (
            <Link href="/configurar" className="rounded-lg border px-3 py-1.5 text-sm font-medium hover:bg-muted">
              Conectar Instagram
            </Link>
          )}
          <InstallButton />
        </span>
      </header>

      <form onSubmit={run} className="mb-6 grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-[1fr_1fr_auto_auto]">
        <label className="text-sm">
          <span className="mb-1 block font-medium">Link ou @ do perfil</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="instagram.com/seuperfil (vazio = sua conta conectada)"
            className="h-9 w-full rounded-lg border bg-background px-3"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Comparar com (opcional)</span>
          <input
            value={competitors}
            onChange={(e) => setCompetitors(e.target.value)}
            placeholder="links ou @ separados por vírgula"
            className="h-9 w-full rounded-lg border bg-background px-3"
          />
        </label>
        <Button type="submit" size="lg" className="self-end" disabled={loading}>
          <Search /> {loading ? "Analisando…" : "Analisar"}
        </Button>
        <Button type="button" variant="outline" size="lg" className="self-end" onClick={() => fileRef.current?.click()}>
          <Upload /> Importar JSON
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])}
        />
      </form>

      {error && <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

      {!main ? (
        <EmptyState />
      ) : (
        <>
          <div className="mb-4 flex items-center gap-4">
            {main.profile.profilePictureUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={main.profile.profilePictureUrl} alt="" className="size-16 rounded-full border object-cover" />
            )}
            <div className="min-w-0">
              <p className="text-lg font-semibold">
                {main.profile.name} <span className="font-normal text-muted-foreground">@{main.profile.username}</span>
              </p>
              <p className="line-clamp-2 text-sm text-muted-foreground">{main.profile.biography}</p>
              <p className="text-xs text-muted-foreground">
                {compact(main.profile.mediaCount)} publicações no total · {main.a.totalPosts} analisadas
              </p>
            </div>
          </div>

          <nav className="mb-4 flex gap-1 overflow-x-auto border-b" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm",
                  tab === t.id ? "border-foreground font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </nav>

          {tab === "overview" && <Overview profile={main.profile} a={main.a} />}
          {tab === "posts" && <PostsPanel profile={main.profile} />}
          {tab === "times" && <TimesPanel a={main.a} />}
          {tab === "content" && <ContentPanel a={main.a} />}
          {tab === "compare" && <ComparePanel items={analyzed} />}
          {tab === "ideas" && <IdeasPanel main={main} others={analyzed.slice(1)} />}
        </>
      )}
    </div>
  );
}

function EmptyState() {
  const features = [
    ["Diagnóstico de alcance", "Taxa de engajamento vs. referência do mercado, frequência e nota do perfil."],
    ["Melhores horários", "Mapa de calor dia × hora com base no histórico real de engajamento."],
    ["Formatos e hashtags", "Quais formatos, hashtags e tamanhos de legenda trazem mais resultado."],
    ["Baixar publicações", "Baixe mídias uma a uma ou todas, e exporte os dados em CSV/JSON."],
    ["Comparar concorrentes", "Coloque até 4 perfis lado a lado e veja quem está ganhando em quê."],
    ["Ideias com IA + internet", "Pesquisa tendências atuais e gera 10 ideias e um calendário de 2 semanas."],
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {features.map(([t, d]) => (
        <div key={t} className="rounded-xl border bg-card p-4">
          <p className="font-medium">{t}</p>
          <p className="text-sm text-muted-foreground">{d}</p>
        </div>
      ))}
      <p className="text-sm text-muted-foreground sm:col-span-2 lg:col-span-3">
        Digite um @ e clique em <strong>Analisar</strong>. Sem a API do Instagram configurada, o app usa dados de demonstração. Para dados reais, clique em <strong>Conectar Instagram</strong>.
      </p>
    </div>
  );
}
