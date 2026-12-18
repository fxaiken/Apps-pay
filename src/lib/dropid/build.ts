import { trackKey, type ParsedLine } from "./parse";
import type { Candidate, Slot, Track } from "./types";

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export interface SourcedLine extends ParsedLine {
  source: Candidate["source"];
  weight?: number;
  author?: string;
}

/**
 * Junta linhas de várias fontes num tracklist: tempos a até `window` segundos
 * de distância viram o mesmo slot; a mesma faixa citada várias vezes soma
 * votos (comentários com mais likes pesam mais). Linhas sem tempo entram em
 * ordem, depois das com tempo, quando não repetem uma faixa já listada.
 */
export function buildSlots(lines: SourcedLine[], window = 45): Slot[] {
  const timed = lines.filter((l) => l.at !== null).sort((a, b) => a.at! - b.at!);
  const slots: Slot[] = [];
  const seen = new Set<string>();

  for (const line of timed) {
    let slot = slots.find((s) => Math.abs(s.at - line.at!) <= window);
    if (!slot) {
      slot = { id: uid(), at: line.at!, candidates: [] };
      slots.push(slot);
    }
    addCandidate(slot, line.track, line.source, line.weight ?? 1, line.author);
    seen.add(trackKey(line.track));
  }

  slots.sort((a, b) => a.at - b.at);

  // Sem tempo: só quando o texto não tinha nenhum tempo (ex.: tracklist numerada).
  if (timed.length === 0) {
    let at = 0;
    for (const line of lines) {
      const key = trackKey(line.track);
      if (seen.has(key)) continue;
      seen.add(key);
      slots.push({ id: uid(), at, candidates: [] });
      addCandidate(slots[slots.length - 1], line.track, line.source, line.weight ?? 1, line.author);
      at += 1; // ordem preservada; tempo desconhecido
    }
  }
  return slots.map(sortCandidates);
}

export function addCandidate(slot: Slot, track: Track, source: Candidate["source"], weight = 1, author?: string) {
  const key = trackKey(track);
  const existing = slot.candidates.find((c) => trackKey(c.track) === key);
  if (existing) {
    existing.votes += weight;
    if (!existing.track.label && track.label) existing.track.label = track.label;
    return existing;
  }
  // "ID - ID" é só um marcador de "desconhecido": some quando chega um nome real.
  const isPlaceholder = (t: Track) => t.artist === "ID" && t.title === "ID";
  if (isPlaceholder(track) && slot.candidates.length) return null;
  slot.candidates = slot.candidates.filter((c) => !isPlaceholder(c.track));
  const c: Candidate = { id: uid(), track, votes: weight, source, author };
  slot.candidates.push(c);
  return c;
}

export function sortCandidates(slot: Slot): Slot {
  return { ...slot, candidates: [...slot.candidates].sort((a, b) => b.votes - a.votes) };
}

export function topTrack(slot: Slot): Track | null {
  return slot.candidates[0]?.track ?? null;
}

/** % do set com faixa identificada (não-ID). */
export function coverage(slots: Slot[]): number {
  if (!slots.length) return 0;
  const known = slots.filter((s) => s.candidates[0] && !s.candidates[0].track.unreleased).length;
  return Math.round((known / slots.length) * 100);
}

/** Tracklist sem tempos (ex.: lista numerada): os slots ficam em 0, 1, 2… */
export function isUntimed(slots: Slot[]): boolean {
  return slots.length > 1 && slots.every((s, i) => s.at === i);
}
