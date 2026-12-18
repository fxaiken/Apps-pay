import { buildSlots, type SourcedLine } from "@/lib/dropid/build";
import { parseTracklist } from "@/lib/dropid/parse";
import type { DjSet } from "@/lib/dropid/types";

export const maxDuration = 60;

/**
 * Importa um set por link e monta o tracklist:
 * - YouTube: descrição + comentários mais relevantes (precisa de YOUTUBE_API_KEY);
 * - Mixcloud: API pública com as "sections" (tracklist oficial do upload);
 * - Texto colado: qualquer descrição/comentários (funciona para SoundCloud e tudo mais).
 */

interface Body {
  url?: string;
  text?: string;
  dj?: string;
  title?: string;
}

type Draft = Omit<DjSet, "id" | "createdAt">;

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }
  const url = body.url?.trim();
  const text = body.text?.slice(0, 200_000) ?? "";

  try {
    let draft: Draft;
    if (url && /youtu\.?be/.test(url)) draft = await fromYouTube(url, text);
    else if (url && /mixcloud\.com/.test(url)) draft = await fromMixcloud(url, text);
    else {
      if (!text.trim()) {
        const hint = url && /soundcloud\.com/.test(url)
          ? "O SoundCloud não tem API aberta. Copie a descrição e os comentários do set e cole no campo de texto."
          : "Cole um link do YouTube ou Mixcloud, ou o texto com o tracklist/comentários.";
        return Response.json({ error: hint }, { status: 400 });
      }
      draft = {
        dj: body.dj?.trim() || "DJ desconhecido",
        title: body.title?.trim() || "Set importado",
        url: url || undefined,
        platform: url && /soundcloud\.com/.test(url) ? "soundcloud" : "manual",
        slots: buildSlots(fromText(text, "comment")),
      };
    }
    if (body.dj?.trim()) draft.dj = body.dj.trim();
    if (body.title?.trim()) draft.title = body.title.trim();
    if (!draft.slots.length) {
      return Response.json({ error: "Não encontrei nenhuma faixa no texto. Linhas no formato “12:30 Artista - Título” funcionam melhor." }, { status: 422 });
    }
    return Response.json({ set: draft });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Falha ao importar." }, { status: 502 });
  }
}

function fromText(text: string, source: SourcedLine["source"], weight = 1, author?: string): SourcedLine[] {
  return parseTracklist(text).map((l) => ({ ...l, source, weight, author }));
}

function youTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1) || null;
    if (u.searchParams.get("v")) return u.searchParams.get("v");
    const m = /\/(live|embed|shorts)\/([\w-]{6,})/.exec(u.pathname);
    return m?.[2] ?? null;
  } catch {
    return null;
  }
}

function isoDuration(iso: string | undefined): number | undefined {
  const m = iso && /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : undefined;
}

async function fromYouTube(url: string, extra: string): Promise<Draft> {
  const id = youTubeId(url);
  if (!id) throw new Error("Link do YouTube inválido.");
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) {
    if (!extra.trim()) throw new Error("Para ler o YouTube direto, configure YOUTUBE_API_KEY. Ou cole a descrição e os comentários do vídeo no campo de texto.");
    return { dj: "DJ desconhecido", title: "Set do YouTube", url, platform: "youtube", slots: buildSlots(fromText(extra, "comment")) };
  }

  const api = "https://www.googleapis.com/youtube/v3";
  const vRes = await fetch(`${api}/videos?part=snippet,contentDetails&id=${id}&key=${key}`);
  const vData = (await vRes.json()) as {
    items?: { snippet: { title: string; description: string; channelTitle: string; publishedAt: string }; contentDetails: { duration: string } }[];
    error?: { message: string };
  };
  if (vData.error) throw new Error(`YouTube: ${vData.error.message}`);
  const video = vData.items?.[0];
  if (!video) throw new Error("Vídeo não encontrado.");

  const lines: SourcedLine[] = [...fromText(video.snippet.description, "description", 3), ...fromText(extra, "comment")];

  // Comentários: até 300 dos mais relevantes. Likes viram peso do voto.
  let pageToken = "";
  for (let page = 0; page < 3; page++) {
    const cRes = await fetch(
      `${api}/commentThreads?part=snippet,replies&videoId=${id}&maxResults=100&order=relevance&textFormat=plainText&key=${key}${pageToken ? `&pageToken=${pageToken}` : ""}`,
    );
    const cData = (await cRes.json()) as {
      items?: {
        snippet: { topLevelComment: { snippet: { textOriginal: string; likeCount: number; authorDisplayName: string } } };
        replies?: { comments: { snippet: { textOriginal: string; likeCount: number; authorDisplayName: string } }[] };
      }[];
      nextPageToken?: string;
      error?: { message: string };
    };
    if (cData.error) break; // comentários desativados: segue só com a descrição
    for (const item of cData.items ?? []) {
      const all = [item.snippet.topLevelComment, ...(item.replies?.comments ?? [])];
      for (const c of all) {
        const s = c.snippet;
        lines.push(...fromText(s.textOriginal, "comment", 1 + Math.log2(1 + s.likeCount), s.authorDisplayName));
      }
    }
    if (!cData.nextPageToken) break;
    pageToken = cData.nextPageToken;
  }

  // Título típico: "DJ @ Evento 2026" / "DJ | Boiler Room ..." / "DJ - Set"
  const [djGuess, ...rest] = video.snippet.title.split(/\s+[@|–—-]\s+/);
  return {
    dj: rest.length ? djGuess.trim() : video.snippet.channelTitle,
    title: rest.length ? rest.join(" · ").trim() : video.snippet.title,
    url: `https://www.youtube.com/watch?v=${id}`,
    platform: "youtube",
    date: video.snippet.publishedAt.slice(0, 10),
    durationSec: isoDuration(video.contentDetails.duration),
    slots: buildSlots(lines),
  };
}

async function fromMixcloud(url: string, extra: string): Promise<Draft> {
  const path = new URL(url).pathname.replace(/\/+$/, "");
  const res = await fetch(`https://api.mixcloud.com${path}/`);
  if (!res.ok) throw new Error("Mix do Mixcloud não encontrado.");
  const data = (await res.json()) as {
    name: string;
    user?: { name: string };
    created_time?: string;
    audio_length?: number;
    description?: string;
    sections?: { start_time?: number; track?: { name: string; artist?: { name: string } } }[];
  };
  const lines: SourcedLine[] = [];
  for (const s of data.sections ?? []) {
    if (!s.track?.name) continue;
    lines.push({
      at: s.start_time ?? null,
      track: { artist: s.track.artist?.name ?? "ID", title: s.track.name },
      raw: "",
      source: "mixcloud",
      weight: 3,
    });
  }
  lines.push(...fromText(data.description ?? "", "description", 2), ...fromText(extra, "comment"));
  return {
    dj: data.user?.name ?? "DJ desconhecido",
    title: data.name,
    url,
    platform: "mixcloud",
    date: data.created_time?.slice(0, 10),
    durationSec: data.audio_length,
    slots: buildSlots(lines),
  };
}
