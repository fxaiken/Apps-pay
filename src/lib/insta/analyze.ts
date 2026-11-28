import type { Analysis, FormatStats, HashtagStats, MediaType, Post, Profile, Recommendation } from "./types";

export const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const FORMAT_LABEL: Record<MediaType, string> = {
  IMAGE: "Foto",
  VIDEO: "Vídeo",
  CAROUSEL_ALBUM: "Carrossel",
  REELS: "Reels",
};

export const engagementOf = (p: Post) => p.likes + p.comments;

export function extractHashtags(caption: string): string[] {
  return Array.from(caption.matchAll(/#([\p{L}\p{N}_]+)/gu), (m) => m[1].toLowerCase());
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function isoWeek(d: Date) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${date.getUTCFullYear()}-S${String(week).padStart(2, "0")}`;
}

export function analyzeProfile(profile: Profile): Analysis {
  const posts = [...profile.posts].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  const followers = Math.max(profile.followers, 1);
  const engagements = posts.map(engagementOf);
  const avgEngagement = avg(engagements);
  const avgLikes = avg(posts.map((p) => p.likes));
  const avgComments = avg(posts.map((p) => p.comments));

  // Frequência
  const times = posts.map((p) => new Date(p.timestamp).getTime());
  const spanDays = times.length > 1 ? (times[0] - times[times.length - 1]) / 86_400_000 : 0;
  const postsPerWeek = spanDays > 0 ? (posts.length / spanDays) * 7 : posts.length;
  const daysSinceLastPost = times.length ? Math.floor((Date.now() - times[0]) / 86_400_000) : null;

  // Mapa de calor dia x hora
  const sums = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const counts = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const p of posts) {
    const d = new Date(p.timestamp);
    sums[d.getDay()][d.getHours()] += engagementOf(p);
    counts[d.getDay()][d.getHours()] += 1;
  }
  const heatmap = sums.map((row, w) => row.map((s, h) => (counts[w][h] ? s / counts[w][h] : 0)));
  const bestSlots = heatmap
    .flatMap((row, weekday) => row.map((v, hour) => ({ weekday, hour, avgEngagement: v, n: counts[weekday][hour] })))
    .filter((s) => s.n > 0)
    .sort((a, b) => b.avgEngagement - a.avgEngagement)
    .slice(0, 5)
    .map(({ weekday, hour, avgEngagement: v }) => ({ weekday, hour, avgEngagement: v }));

  // Formatos
  const formatMap = new Map<MediaType, Post[]>();
  for (const p of posts) formatMap.set(p.mediaType, [...(formatMap.get(p.mediaType) ?? []), p]);
  const byFormat: FormatStats[] = [...formatMap.entries()]
    .map(([mediaType, ps]) => {
      const e = avg(ps.map(engagementOf));
      return { mediaType, count: ps.length, avgEngagement: e, avgEngagementRate: (e / followers) * 100 };
    })
    .sort((a, b) => b.avgEngagement - a.avgEngagement);

  // Hashtags
  const tagMap = new Map<string, number[]>();
  for (const p of posts) for (const t of new Set(extractHashtags(p.caption))) tagMap.set(t, [...(tagMap.get(t) ?? []), engagementOf(p)]);
  const hashtags: HashtagStats[] = [...tagMap.entries()]
    .map(([tag, es]) => ({ tag, uses: es.length, avgEngagement: avg(es), liftVsAverage: avgEngagement ? avg(es) / avgEngagement : 0 }))
    .sort((a, b) => b.uses - a.uses || b.avgEngagement - a.avgEngagement);

  // Tamanho da legenda (sem hashtags)
  const buckets = [
    { bucket: "Curta (< 60)", min: 0, max: 60 },
    { bucket: "Média (60–200)", min: 60, max: 200 },
    { bucket: "Longa (200–500)", min: 200, max: 500 },
    { bucket: "Muito longa (500+)", min: 500, max: Infinity },
  ];
  const captionLength = buckets
    .map((b) => {
      const ps = posts.filter((p) => {
        const len = p.caption.replace(/#[\p{L}\p{N}_]+/gu, "").trim().length;
        return len >= b.min && len < b.max;
      });
      return { bucket: b.bucket, count: ps.length, avgEngagement: avg(ps.map(engagementOf)) };
    })
    .filter((b) => b.count > 0);

  const ranked = [...posts].sort((a, b) => engagementOf(b) - engagementOf(a));

  // Tendência semanal (ordem cronológica)
  const weekMap = new Map<string, number[]>();
  for (const p of [...posts].reverse()) {
    const k = isoWeek(new Date(p.timestamp));
    weekMap.set(k, [...(weekMap.get(k) ?? []), engagementOf(p)]);
  }
  const trend = [...weekMap.entries()].map(([week, es]) => ({ week, posts: es.length, avgEngagement: avg(es) }));

  const engagementRate = (avgEngagement / followers) * 100;
  const commentToLikeRatio = avgLikes ? avgComments / avgLikes : 0;

  const base = {
    totalPosts: posts.length,
    avgLikes,
    avgComments,
    avgEngagement,
    engagementRate,
    commentToLikeRatio,
    postsPerWeek,
    daysSinceLastPost,
    heatmap,
    bestSlots,
    byFormat,
    hashtags,
    captionLength,
    topPosts: ranked.slice(0, 6),
    worstPosts: ranked.slice(-3).reverse(),
    trend,
  };

  return { ...base, recommendations: recommend(base, profile), healthScore: healthScore(base) };
}

type Base = Omit<Analysis, "recommendations" | "healthScore">;

/** Taxa de engajamento de referência por faixa de seguidores (aprox. mercado). */
export function benchmarkRate(followers: number) {
  if (followers < 10_000) return 4;
  if (followers < 50_000) return 2.5;
  if (followers < 250_000) return 1.8;
  return 1.2;
}

function healthScore(a: Base): number {
  if (!a.totalPosts) return 0;
  const er = Math.min(a.engagementRate / 5, 1) * 45;
  const freq = Math.min(a.postsPerWeek / 4, 1) * 25;
  const recency = a.daysSinceLastPost === null ? 0 : Math.max(0, 1 - a.daysSinceLastPost / 14) * 15;
  const conversation = Math.min(a.commentToLikeRatio / 0.05, 1) * 15;
  return Math.round(er + freq + recency + conversation);
}

function recommend(a: Base, profile: Profile): Recommendation[] {
  const recs: Recommendation[] = [];
  const bench = benchmarkRate(profile.followers);
  const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

  if (a.engagementRate < bench) {
    recs.push({
      impact: "alto",
      title: `Engajamento abaixo da média (${fmt(a.engagementRate)}% vs ~${bench}%)`,
      detail:
        "Contas desse tamanho costumam ter mais interação. Abra os posts com um gancho forte nos 2 primeiros segundos/linhas, faça perguntas diretas e responda todos os comentários na primeira hora.",
    });
  } else {
    recs.push({
      impact: "baixo",
      title: `Engajamento saudável (${fmt(a.engagementRate)}% vs ~${bench}% de referência)`,
      detail: "Seu público já interage bem. Foque em alcance: Reels, colaborações (collab posts) e conteúdo compartilhável.",
    });
  }

  const best = a.byFormat[0];
  const worst = a.byFormat[a.byFormat.length - 1];
  if (best && worst && best !== worst && best.avgEngagement > worst.avgEngagement * 1.2) {
    const share = best.count / a.totalPosts;
    recs.push({
      impact: share < 0.4 ? "alto" : "médio",
      title: `${FORMAT_LABEL[best.mediaType]} rende ${fmt((best.avgEngagement / worst.avgEngagement - 1) * 100)}% mais que ${FORMAT_LABEL[worst.mediaType]}`,
      detail: `Hoje só ${fmt(share * 100)}% dos seus posts são ${FORMAT_LABEL[best.mediaType]}. Aumente essa proporção e reaproveite os temas que já funcionaram nesse formato.`,
    });
  }

  if (!a.byFormat.some((f) => f.mediaType === "REELS")) {
    recs.push({
      impact: "alto",
      title: "Nenhum Reels nas publicações analisadas",
      detail: "Reels é o formato com maior distribuição para não seguidores. Teste 2–3 Reels por semana de 7–15s com legenda na tela.",
    });
  }

  if (a.bestSlots.length) {
    const s = a.bestSlots.slice(0, 3).map((x) => `${WEEKDAYS[x.weekday]} ${String(x.hour).padStart(2, "0")}h`);
    recs.push({
      impact: "médio",
      title: `Melhores horários: ${s.join(", ")}`,
      detail: "Programe seus melhores conteúdos para esses horários e publique ~30 min antes do pico para ganhar tração inicial.",
    });
  }

  if (a.postsPerWeek < 3) {
    recs.push({
      impact: "alto",
      title: `Frequência baixa (${fmt(a.postsPerWeek)} posts/semana)`,
      detail: "Consistência pesa no alcance. Meta realista: 3–5 posts por semana + stories diários. Use um calendário e produza em lote.",
    });
  }
  if (a.daysSinceLastPost !== null && a.daysSinceLastPost > 7) {
    recs.push({
      impact: "alto",
      title: `Sem publicar há ${a.daysSinceLastPost} dias`,
      detail: "Longos intervalos derrubam a distribuição. Volte com um post do formato que mais engaja.",
    });
  }

  const avgTags = avg(a.topPosts.map((p) => extractHashtags(p.caption).length));
  const lifted = a.hashtags.filter((h) => h.uses >= 3 && h.liftVsAverage > 1.15).slice(0, 5);
  if (lifted.length) {
    recs.push({
      impact: "médio",
      title: `Hashtags que puxam engajamento: ${lifted.map((h) => "#" + h.tag).join(" ")}`,
      detail: `Seus melhores posts usam em média ${fmt(avgTags)} hashtags. Prefira 3–5 hashtags específicas do nicho a dezenas genéricas.`,
    });
  }

  const bestCaption = [...a.captionLength].sort((x, y) => y.avgEngagement - x.avgEngagement)[0];
  if (bestCaption && a.captionLength.length > 1) {
    recs.push({
      impact: "baixo",
      title: `Legendas "${bestCaption.bucket}" performam melhor`,
      detail: "Ajuste o tamanho das legendas a esse padrão. Termine com uma chamada para ação (salvar, comentar, compartilhar).",
    });
  }

  if (a.commentToLikeRatio < 0.02) {
    recs.push({
      impact: "médio",
      title: "Pouca conversa nos posts",
      detail: "A proporção de comentários por curtida está baixa. Use perguntas, enquetes nos stories e 'comente X para receber Y'.",
    });
  }

  const order = { alto: 0, médio: 1, baixo: 2 };
  return recs.sort((x, y) => order[x.impact] - order[y.impact]);
}

/** Resumo compacto do perfil para enviar à IA. */
export function summarizeForAI(profile: Profile, a: Analysis) {
  return {
    username: profile.username,
    biography: profile.biography,
    followers: profile.followers,
    engagementRate: Number(a.engagementRate.toFixed(2)),
    postsPerWeek: Number(a.postsPerWeek.toFixed(1)),
    formats: a.byFormat.map((f) => ({ format: FORMAT_LABEL[f.mediaType], posts: f.count, avgEngagement: Math.round(f.avgEngagement) })),
    bestSlots: a.bestSlots.map((s) => `${WEEKDAYS[s.weekday]} ${s.hour}h`),
    topHashtags: a.hashtags.slice(0, 15).map((h) => h.tag),
    topPosts: a.topPosts.map((p) => ({ format: FORMAT_LABEL[p.mediaType], engagement: engagementOf(p), caption: p.caption.slice(0, 300) })),
    worstPosts: a.worstPosts.map((p) => ({ format: FORMAT_LABEL[p.mediaType], engagement: engagementOf(p), caption: p.caption.slice(0, 200) })),
  };
}

export function postsToCsv(posts: Post[]): string {
  const esc = (v: string | number | undefined | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = ["id", "data", "formato", "curtidas", "comentarios", "visualizacoes", "engajamento", "hashtags", "link", "legenda"];
  const rows = posts.map((p) =>
    [p.id, p.timestamp, FORMAT_LABEL[p.mediaType], p.likes, p.comments, p.views, engagementOf(p), extractHashtags(p.caption).join(" "), p.permalink, p.caption]
      .map(esc)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}
