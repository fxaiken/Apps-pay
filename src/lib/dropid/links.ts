import { formatTime } from "./parse";
import type { CrateItem, DjSet, Track } from "./types";

const q = (t: Track) => encodeURIComponent(`${t.artist} ${t.title}`.replace(/\bID\b/g, "").trim());

export function searchLinks(t: Track) {
  return {
    spotify: t.links?.spotify ?? `https://open.spotify.com/search/${q(t)}`,
    appleMusic: t.links?.appleMusic ?? `https://music.apple.com/search?term=${q(t)}`,
    soundcloud: `https://soundcloud.com/search?q=${q(t)}`,
    beatport: `https://www.beatport.com/search?q=${q(t)}`,
    youtube: `https://www.youtube.com/results?search_query=${q(t)}`,
  };
}

/** Link para abrir o set já no momento da faixa (o YouTube aceita ?t=). */
export function timestampUrl(set: DjSet, at: number): string | undefined {
  if (!set.url) return undefined;
  if (set.platform === "youtube") {
    const u = new URL(set.url);
    u.searchParams.set("t", `${Math.floor(at)}s`);
    return u.toString();
  }
  if (set.platform === "soundcloud") return `${set.url}#t=${formatTime(at)}`;
  return set.url;
}

export function setToText(set: DjSet): string {
  const header = [`${set.dj} — ${set.title}`, set.venue, set.date].filter(Boolean).join(" · ");
  const lines = set.slots.map((s, i) => {
    const t = s.candidates[0]?.track;
    const name = t ? `${t.artist} - ${t.title}${t.label ? ` [${t.label}]` : ""}` : "ID - ID";
    return `${String(i + 1).padStart(2, "0")}. ${formatTime(s.at)} ${name}`;
  });
  return [header, "", ...lines, "", "Tracklist feito com DropID"].join("\n");
}

const csvCell = (v: string | number | undefined) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export function crateToCsv(items: CrateItem[], sets: DjSet[]): string {
  const rows = [["artista", "titulo", "label", "nao_lancada", "set", "tempo", "spotify"]];
  for (const it of items) {
    const set = sets.find((s) => s.id === it.setId);
    rows.push([
      it.track.artist,
      it.track.title,
      it.track.label ?? "",
      it.track.unreleased ? "sim" : "",
      set ? `${set.dj} — ${set.title}` : "",
      it.at !== undefined ? formatTime(it.at) : "",
      searchLinks(it.track).spotify,
    ]);
  }
  return rows.map((r) => r.map(csvCell).join(",")).join("\n");
}

export function download(name: string, content: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
