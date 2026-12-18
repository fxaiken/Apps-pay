import type { Track } from "./types";

/**
 * Coração do "importar set": transformar texto livre (descrição de vídeo,
 * comentários "faixa em 45:20?? é X - Y", tracklists coladas) em pares
 * tempo → faixa. É o mesmo truque que apps de tracklist usam: a comunidade
 * já escreve os IDs nos comentários; basta ler direito.
 */

export interface ParsedLine {
  at: number | null;
  track: Track;
  raw: string;
}

const TIME = /(?<!\d)(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?!\d)/;
const DASH = /\s+[-–—]\s+|\s[-–—]|[-–—]\s/;
const UNRELEASED = /^(id|\?+|unknown|desconhecid[ao]|unreleased|não lançad[ao])$/i;

export function parseTime(text: string): number | null {
  const m = TIME.exec(text);
  if (!m) return null;
  const h = m[1] ? Number(m[1]) : 0;
  const min = Number(m[2]);
  const s = Number(m[3]);
  if (s > 59 || (m[1] && min > 59)) return null;
  return h * 3600 + min * 60 + s;
}

export function formatTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

function clean(s: string): string {
  return s
    .replace(/^[\s.)\]:#|•*>-]+/, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[^\p{L}\p{N})\]'"!?.&]+$/u, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** "Artista - Título [Label]" → Track, ou null se a linha não parece uma faixa. */
export function parseTrackText(input: string): Track | null {
  let text = clean(input)
    // prefixos comuns em comentários
    .replace(/^(track\s*id|id|faixa|tune|song|música)\s*(is|é|:|=|\?)+\s*/i, "")
    .replace(/^(acho que (é|e)|eu acho que (é|e)|i think it'?s|pretty sure it'?s|it'?s|é|is)\s+/i, "")
    .replace(/^\d{1,3}[.)]\s+/, "");
  if (!text) return null;

  let label: string | undefined;
  const labelMatch = /\s*[[(]([^\])]+)[\])]\s*$/.exec(text);
  if (labelMatch && !/remix|edit|mix|dub|vip|bootleg|rework|flip/i.test(labelMatch[1])) {
    label = labelMatch[1].trim();
    text = text.slice(0, labelMatch.index).trim();
  }

  const dash = DASH.exec(text);
  if (!dash) {
    if (UNRELEASED.test(text)) return { artist: "ID", title: "ID", unreleased: true };
    return null;
  }
  const artist = clean(text.slice(0, dash.index));
  // Comentários costumam continuar a frase: "A - B, ele tocou isso ontem" / "A - B mas não tenho certeza".
  const title = clean(
    text
      .slice(dash.index + dash[0].length)
      .split(/,\s+(?=[a-zà-ú])|\s+(?:mas|but|acho|i think|eu acho|right\?|né)\b/)[0],
  );
  if (!artist || !title || artist.length > 80 || title.length > 120) return null;

  const unreleased = UNRELEASED.test(artist) || UNRELEASED.test(title) || /\bunreleased\b|\bforthcoming\b/i.test(text);
  return { artist, title, label, unreleased: unreleased || undefined };
}

/**
 * Lê um bloco de texto (descrição, tracklist ou um comentário) e devolve as
 * linhas que parecem faixas. Tempo pode vir antes ("12:30 A - B"), depois
 * ("A - B 12:30") ou no meio de uma frase ("o de 1:02:10 é A - B").
 */
export function parseTracklist(text: string): ParsedLine[] {
  const out: ParsedLine[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const raw = rawLine.trim();
    if (raw.length < 3) continue;
    const at = parseTime(raw);
    let rest = raw;
    if (at !== null) {
      const m = TIME.exec(raw)!;
      const before = raw.slice(0, m.index);
      const after = raw.slice(m.index + m[0].length);
      // Se depois do tempo há "A - B", usa; senão tenta o que veio antes.
      rest = DASH.test(after) || !DASH.test(before) ? after : before;
      rest = rest.replace(/^\s*(is|é|=|:|->|→)\s*/i, "").replace(/^[^\p{L}\p{N}]*(is|é)\s+/iu, "");
    }
    const track = parseTrackText(rest);
    if (track) out.push({ at, track, raw });
  }
  return out;
}

/** Chave para juntar a mesma faixa escrita de jeitos diferentes. */
export function trackKey(t: Track): string {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\(.*?\)|\[.*?\]/g, "")
      .replace(/\b(feat|ft)\.?.*$/, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  return `${norm(t.artist)}|${norm(t.title)}`;
}
