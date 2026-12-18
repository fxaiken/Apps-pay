import { buildSlots } from "./build";
import { parseTracklist } from "./parse";
import type { DjSet, Track } from "./types";

/**
 * Sets de EXEMPLO para o app não abrir vazio. DJs, faixas e eventos são
 * fictícios — servem só para mostrar como o tracklist, os votos e o crate
 * funcionam. Apague à vontade na aba Sets.
 */
const RAW: { dj: string; title: string; venue: string; date: string; durationSec: number; text: string; comments: string }[] = [
  {
    dj: "Lua Maré",
    title: "Sunset Session",
    venue: "Praia do Farol (exemplo)",
    date: "2026-11-21",
    durationSec: 3 * 3600,
    text: `0:00 Lua Maré - Abertura Salgada
6:40 Coral Kid - Driftwood [Maré Records]
13:05 Nina Ostra - Low Tide Club
19:30 ID - ID
26:10 Kaiser Fumaça - Dois Sóis (Lua Maré Edit)
33:45 Paulo Neblina - Pressure Drop [Neblina Audio]
41:20 ID - ID
48:00 Coral Kid & Nina Ostra - Areia Quente`,
    comments: `19:30 é Bento Lago - Night Swim, ele tocou isso no outro set também
o de 41:20 é unreleased da Lua Maré, ela postou nos stories
19:31 Bento Lago - Night Swim 🔥`,
  },
  {
    dj: "Bento Lago",
    title: "Warehouse 03 — Closing Set",
    venue: "Galpão Norte (exemplo)",
    date: "2026-10-04",
    durationSec: 2 * 3600,
    text: `00:00 Bento Lago - Concreto
05:50 Vera Trovão - Metal Rain
11:15 ID - ID
17:40 Duo Fábrica - Linha 4 [Fábrica Tracks]
23:00 Vera Trovão - Ferrugem (Bento Lago Remix)
29:35 ID - ID`,
    comments: `11:15 ? alguém?
11:15 Duo Fábrica - Turno da Noite
29:35 acho que é Kaiser Fumaça - Sem Freio, mas não tenho certeza`,
  },
  {
    dj: "Nina Ostra",
    title: "Radio Show #12",
    venue: "Rádio Concha (exemplo)",
    date: "2026-12-02",
    durationSec: 3600,
    text: `1. Nina Ostra - Pérola
2. Paulo Neblina - Garoa
3. Coral Kid - Recife de Neon
4. ID - ID
5. Lua Maré - Correnteza`,
    comments: "",
  },
];

export function seedSets(): DjSet[] {
  return RAW.map((r, i) => {
    const lines = [
      ...parseTracklist(r.text).map((l) => ({ ...l, source: "description" as const, weight: 2 })),
      ...parseTracklist(r.comments).map((l) => ({ ...l, source: "comment" as const, weight: 1, author: "comunidade" })),
    ];
    return {
      id: `demo-${i + 1}`,
      dj: r.dj,
      title: r.title,
      venue: r.venue,
      date: r.date,
      platform: "manual",
      durationSec: r.durationSec,
      slots: buildSlots(lines),
      createdAt: Date.parse(r.date),
      demo: true,
    };
  });
}

/** Catálogo fictício do modo demonstração do reconhecimento de áudio. */
export const DEMO_CATALOG: Track[] = [
  { artist: "Coral Kid", title: "Driftwood", label: "Maré Records" },
  { artist: "Bento Lago", title: "Night Swim" },
  { artist: "Vera Trovão", title: "Metal Rain" },
  { artist: "Paulo Neblina", title: "Pressure Drop", label: "Neblina Audio" },
  { artist: "Duo Fábrica", title: "Linha 4", label: "Fábrica Tracks" },
  { artist: "Lua Maré", title: "ID", unreleased: true },
];
