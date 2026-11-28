"use client";

import { useMemo, useState } from "react";
import { Download, ExternalLink, Heart, MessageCircle, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { benchmarkRate, engagementOf, FORMAT_LABEL, postsToCsv, WEEKDAYS } from "@/lib/insta/analyze";
import type { Analysis, MediaType, Post, Profile } from "@/lib/insta/types";
import { Badge, Card, CardTitle, compact, HBar, nf, Stat } from "./ui";

function saveFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const mediaDownloadUrl = (p: Post, username: string) =>
  p.mediaUrl ? `/api/media?url=${encodeURIComponent(p.mediaUrl)}&name=${encodeURIComponent(`${username}_${p.id}`)}` : null;

/* ---------------------------------- Visão geral ---------------------------------- */

export function Overview({ profile, a }: { profile: Profile; a: Analysis }) {
  const bench = benchmarkRate(profile.followers);
  const maxFormat = Math.max(...a.byFormat.map((f) => f.avgEngagement), 0);
  const maxTrend = Math.max(...a.trend.map((t) => t.avgEngagement), 0);
  const scoreTone = a.healthScore >= 70 ? "good" : a.healthScore >= 45 ? "warn" : "bad";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Stat label="Seguidores" value={compact(profile.followers)} sub={`${compact(profile.following)} seguindo`} />
        <Stat
          label="Engajamento"
          value={`${nf(a.engagementRate, 2)}%`}
          sub={<Badge tone={a.engagementRate >= bench ? "good" : "warn"}>{a.engagementRate >= bench ? "▲ acima" : "▼ abaixo"} de ~{bench}%</Badge>}
        />
        <Stat label="Média de curtidas" value={compact(a.avgLikes)} />
        <Stat label="Média de comentários" value={compact(a.avgComments)} sub={`${nf(a.commentToLikeRatio * 100, 1)} por 100 curtidas`} />
        <Stat
          label="Posts por semana"
          value={nf(a.postsPerWeek, 1)}
          sub={a.daysSinceLastPost !== null ? `último há ${a.daysSinceLastPost} dia(s)` : undefined}
        />
        <Stat label="Nota do perfil" value={`${a.healthScore}/100`} sub={<Badge tone={scoreTone}>{scoreTone === "good" ? "Ótimo" : scoreTone === "warn" ? "Pode melhorar" : "Atenção"}</Badge>} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardTitle hint="Ações priorizadas pelo impacto esperado no alcance">Como conseguir mais alcance</CardTitle>
          <ol className="space-y-3">
            {a.recommendations.map((r, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-0.5 w-12 shrink-0">
                <Badge tone={r.impact === "alto" ? "bad" : r.impact === "médio" ? "warn" : "neutral"}>{r.impact}</Badge>
                </span>
                <div>
                  <p className="font-medium">{r.title}</p>
                  <p className="text-sm text-muted-foreground">{r.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardTitle hint="Engajamento médio (curtidas + comentários) por post">Desempenho por formato</CardTitle>
            <div className="space-y-2">
              {a.byFormat.map((f) => (
                <HBar
                  key={f.mediaType}
                  label={`${FORMAT_LABEL[f.mediaType]} (${f.count})`}
                  value={f.avgEngagement}
                  max={maxFormat}
                  display={compact(f.avgEngagement)}
                />
              ))}
            </div>
          </Card>
          <Card>
            <CardTitle hint="Engajamento médio por post em cada semana">Tendência semanal</CardTitle>
            <div className="flex h-32 items-end gap-[2px]" role="img" aria-label="Engajamento médio por semana">
              {a.trend.map((t) => (
                <div
                  key={t.week}
                  className="group relative flex-1 rounded-t-[4px] bg-[var(--viz-series)] hover:opacity-80"
                  style={{ height: `${maxTrend ? Math.max(3, (t.avgEngagement / maxTrend) * 100) : 0}%` }}
                  title={`${t.week}: ${nf(t.avgEngagement)} de engajamento médio · ${t.posts} post(s)`}
                />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>{a.trend[0]?.week}</span>
              <span>{a.trend[a.trend.length - 1]?.week}</span>
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <CardTitle hint="Os posts com mais engajamento: entenda o padrão e repita">Melhores publicações</CardTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {a.topPosts.map((p) => (
            <PostCard key={p.id} post={p} username={profile.username} small />
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ---------------------------------- Publicações ---------------------------------- */

function PostCard({ post, username, small }: { post: Post; username: string; small?: boolean }) {
  const dl = mediaDownloadUrl(post, username);
  return (
    <article className="overflow-hidden rounded-lg border bg-background">
      <div className="relative aspect-square bg-muted">
        {post.thumbnailUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
        <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
          {FORMAT_LABEL[post.mediaType]}
        </span>
      </div>
      <div className="space-y-1.5 p-2 text-xs">
        <div className="flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
          <span className="inline-flex items-center gap-1"><Heart className="size-3" />{compact(post.likes)}</span>
          <span className="inline-flex items-center gap-1"><MessageCircle className="size-3" />{compact(post.comments)}</span>
          {post.views !== undefined && <span className="inline-flex items-center gap-1"><Eye className="size-3" />{compact(post.views)}</span>}
        </div>
        {!small && <p className="line-clamp-2 text-muted-foreground">{post.caption || "(sem legenda)"}</p>}
        <p className="text-muted-foreground">{new Date(post.timestamp).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p>
        {!small && (
          <div className="flex gap-1 pt-1">
            {dl && (
              <a href={dl} className="inline-flex items-center gap-1 rounded-md border px-2 py-1 hover:bg-muted">
                <Download className="size-3" /> Baixar
              </a>
            )}
            {post.permalink && (
              <a href={post.permalink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md border px-2 py-1 hover:bg-muted">
                <ExternalLink className="size-3" /> Abrir
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export function PostsPanel({ profile }: { profile: Profile }) {
  const [format, setFormat] = useState<MediaType | "ALL">("ALL");
  const [sort, setSort] = useState<"recent" | "engagement">("recent");
  const [downloading, setDownloading] = useState<string | null>(null);

  const posts = useMemo(() => {
    const list = profile.posts.filter((p) => format === "ALL" || p.mediaType === format);
    return sort === "recent"
      ? [...list].sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      : [...list].sort((a, b) => engagementOf(b) - engagementOf(a));
  }, [profile.posts, format, sort]);

  const formats = [...new Set(profile.posts.map((p) => p.mediaType))];

  async function downloadAll() {
    const items = posts.filter((p) => p.mediaUrl);
    for (let i = 0; i < items.length; i++) {
      setDownloading(`${i + 1}/${items.length}`);
      const a = Object.assign(document.createElement("a"), { href: mediaDownloadUrl(items[i], profile.username)! });
      a.click();
      await new Promise((r) => setTimeout(r, 700));
    }
    setDownloading(null);
  }

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          value={format}
          onChange={(e) => setFormat(e.target.value as MediaType | "ALL")}
          className="h-8 rounded-lg border bg-background px-2 text-sm"
          aria-label="Filtrar por formato"
        >
          <option value="ALL">Todos os formatos</option>
          {formats.map((f) => (
            <option key={f} value={f}>{FORMAT_LABEL[f]}</option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as "recent" | "engagement")}
          className="h-8 rounded-lg border bg-background px-2 text-sm"
          aria-label="Ordenar"
        >
          <option value="recent">Mais recentes</option>
          <option value="engagement">Mais engajamento</option>
        </select>
        <span className="text-sm text-muted-foreground">{posts.length} publicações</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => saveFile(`${profile.username}_posts.csv`, postsToCsv(posts), "text/csv")}>
            Exportar CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => saveFile(`${profile.username}.json`, JSON.stringify(profile, null, 2), "application/json")}>
            Exportar JSON
          </Button>
          <Button size="sm" onClick={downloadAll} disabled={downloading !== null}>
            <Download /> {downloading ? `Baixando ${downloading}` : "Baixar todas as mídias"}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {posts.map((p) => (
          <PostCard key={p.id} post={p} username={profile.username} />
        ))}
      </div>
    </Card>
  );
}

/* ---------------------------------- Horários ---------------------------------- */

export function TimesPanel({ a }: { a: Analysis }) {
  const max = Math.max(...a.heatmap.flat(), 0);
  return (
    <div className="grid gap-4 lg:grid-cols-4">
      <Card className="overflow-x-auto lg:col-span-3">
        <CardTitle hint="Engajamento médio dos posts publicados em cada dia/horário (seu fuso). Mais escuro = melhor.">
          Mapa de calor: quando publicar
        </CardTitle>
        <table className="w-full min-w-[640px] table-fixed border-separate border-spacing-[2px] text-[10px]">
          <thead>
            <tr>
              <th className="w-9" />
              {Array.from({ length: 24 }, (_, h) => (
                <th key={h} className="overflow-visible whitespace-nowrap text-left font-normal text-muted-foreground">{h % 3 === 0 ? `${h}h` : ""}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {a.heatmap.map((row, w) => (
              <tr key={w}>
                <th className="pr-1 text-right font-normal text-muted-foreground">{WEEKDAYS[w]}</th>
                {row.map((v, h) => (
                  <td
                    key={h}
                    className="h-6 rounded-[3px]"
                    style={{
                      background: v
                        ? `color-mix(in oklab, #0e3d7e ${Math.round((v / max) * 100)}%, #cce3fd)`
                        : "var(--muted)",
                    }}
                    title={v ? `${WEEKDAYS[w]} ${h}h: ${nf(v)} de engajamento médio` : `${WEEKDAYS[w]} ${h}h: sem posts`}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <span>Menos</span>
          <span className="h-2 w-24 rounded" style={{ background: "linear-gradient(90deg,#cce3fd,#0e3d7e)" }} />
          <span>Mais</span>
          <span className="ml-3 inline-block size-3 rounded-[3px] bg-muted" /> sem posts
        </div>
      </Card>
      <Card>
        <CardTitle hint="Com base no histórico do perfil">Top 5 horários</CardTitle>
        <ol className="space-y-2 text-sm">
          {a.bestSlots.map((s, i) => (
            <li key={i} className="flex justify-between">
              <span>{i + 1}. {WEEKDAYS[s.weekday]} às {String(s.hour).padStart(2, "0")}h</span>
              <span className="tabular-nums text-muted-foreground">{compact(s.avgEngagement)}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-muted-foreground">
          Dica: horários sem posts aparecem em cinza — teste alguns deles para descobrir novas janelas.
        </p>
      </Card>
    </div>
  );
}

/* ---------------------------------- Hashtags & legendas ---------------------------------- */

export function ContentPanel({ a }: { a: Analysis }) {
  const maxCap = Math.max(...a.captionLength.map((c) => c.avgEngagement), 0);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardTitle hint="Desempenho dos posts que usaram cada hashtag, comparado à média do perfil">Hashtags</CardTitle>
        {a.hashtags.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma hashtag encontrada nas legendas.</p>
        ) : (
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 font-medium">Hashtag</th>
                  <th className="py-2 text-right font-medium">Usos</th>
                  <th className="py-2 text-right font-medium">Engaj. médio</th>
                  <th className="py-2 text-right font-medium">vs média</th>
                </tr>
              </thead>
              <tbody>
                {a.hashtags.slice(0, 40).map((h) => {
                  const lift = (h.liftVsAverage - 1) * 100;
                  return (
                    <tr key={h.tag} className="border-t">
                      <td className="py-1.5">#{h.tag}</td>
                      <td className="py-1.5 text-right tabular-nums">{h.uses}</td>
                      <td className="py-1.5 text-right tabular-nums">{compact(h.avgEngagement)}</td>
                      <td className="py-1.5 text-right">
                        <Badge tone={lift > 10 ? "good" : lift < -10 ? "bad" : "neutral"}>
                          {lift > 0 ? "▲" : lift < 0 ? "▼" : "•"} {nf(Math.abs(lift))}%
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card>
        <CardTitle hint="Engajamento médio pelo tamanho da legenda (sem hashtags)">Tamanho da legenda</CardTitle>
        <div className="space-y-2">
          {a.captionLength.map((c) => (
            <HBar key={c.bucket} label={`${c.bucket} (${c.count})`} value={c.avgEngagement} max={maxCap} display={compact(c.avgEngagement)} />
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ---------------------------------- Comparar ---------------------------------- */

export function ComparePanel({ items }: { items: { profile: Profile; a: Analysis }[] }) {
  if (items.length < 2) {
    return (
      <Card>
        <p className="text-sm text-muted-foreground">
          Adicione concorrentes ou perfis de referência no campo “Comparar com” para ver o comparativo lado a lado.
        </p>
      </Card>
    );
  }
  const rows: { label: string; get: (x: { profile: Profile; a: Analysis }) => number; fmt: (n: number) => string }[] = [
    { label: "Seguidores", get: (x) => x.profile.followers, fmt: compact },
    { label: "Taxa de engajamento", get: (x) => x.a.engagementRate, fmt: (n) => `${nf(n, 2)}%` },
    { label: "Média de curtidas", get: (x) => x.a.avgLikes, fmt: compact },
    { label: "Média de comentários", get: (x) => x.a.avgComments, fmt: compact },
    { label: "Posts por semana", get: (x) => x.a.postsPerWeek, fmt: (n) => nf(n, 1) },
    { label: "% Reels", get: (x) => ((x.a.byFormat.find((f) => f.mediaType === "REELS")?.count ?? 0) / Math.max(x.a.totalPosts, 1)) * 100, fmt: (n) => `${nf(n)}%` },
    { label: "Nota do perfil", get: (x) => x.a.healthScore, fmt: (n) => `${n}/100` },
  ];
  return (
    <Card className="overflow-x-auto">
      <CardTitle hint="O melhor valor de cada linha fica destacado">Comparativo</CardTitle>
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="py-2 font-medium">Métrica</th>
            {items.map((x) => (
              <th key={x.profile.username} className="py-2 text-right font-medium">@{x.profile.username}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const vals = items.map(r.get);
            const best = Math.max(...vals);
            return (
              <tr key={r.label} className="border-t">
                <td className="py-2 text-muted-foreground">{r.label}</td>
                {vals.map((v, i) => (
                  <td key={i} className={`py-2 text-right tabular-nums ${v === best ? "font-semibold" : ""}`}>
                    {r.fmt(v)} {v === best && "★"}
                  </td>
                ))}
              </tr>
            );
          })}
          <tr className="border-t">
            <td className="py-2 text-muted-foreground">Melhor formato</td>
            {items.map((x) => (
              <td key={x.profile.username} className="py-2 text-right">{x.a.byFormat[0] ? FORMAT_LABEL[x.a.byFormat[0].mediaType] : "—"}</td>
            ))}
          </tr>
          <tr className="border-t">
            <td className="py-2 text-muted-foreground">Melhor horário</td>
            {items.map((x) => (
              <td key={x.profile.username} className="py-2 text-right">
                {x.a.bestSlots[0] ? `${WEEKDAYS[x.a.bestSlots[0].weekday]} ${x.a.bestSlots[0].hour}h` : "—"}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </Card>
  );
}
