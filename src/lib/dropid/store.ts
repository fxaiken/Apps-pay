"use client";

import { useCallback, useEffect, useState } from "react";
import { addCandidate, sortCandidates, uid } from "./build";
import { trackKey } from "./parse";
import { seedSets } from "./seed";
import type { CrateItem, DjSet, Profile, Track } from "./types";

/**
 * Estado do app guardado no navegador (localStorage). Sem conta, sem servidor
 * de banco: cada pessoa tem seus sets, votos, crate e DJs seguidos. Uma versão
 * "comunidade" trocaria isto por um banco compartilhado mantendo a mesma API.
 */

interface State {
  sets: DjSet[];
  crate: CrateItem[];
  profile: Profile;
}

const KEY = "dropid:v1";
export const POINTS = { addId: 10, vote: 2, importSet: 5, recordSet: 15 } as const;

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as State;
  } catch {
    // armazenamento corrompido ou bloqueado: recomeça
  }
  return { sets: seedSets(), crate: [], profile: { points: 0, following: [] } };
}

const points = (s: State, n: number): Profile => ({ ...s.profile, points: Math.max(0, s.profile.points + n) });
const mapSet = (s: State, setId: string, fn: (set: DjSet) => DjSet): DjSet[] => s.sets.map((x) => (x.id === setId ? fn(x) : x));

export function useDropId() {
  const [state, setState] = useState<State | null>(null);

  useEffect(() => {
    // Carrega só no cliente para não divergir do HTML do servidor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(load());
  }, []);

  useEffect(() => {
    if (!state) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // cota cheia: segue só em memória
    }
  }, [state]);

  const update = useCallback((fn: (s: State) => State) => setState((s) => (s ? fn(s) : s)), []);
  return {
    ready: state !== null,
    sets: state?.sets ?? [],
    crate: state?.crate ?? [],
    profile: state?.profile ?? { points: 0, following: [] },

    saveSet: useCallback(
      (set: DjSet, reward: number = POINTS.importSet) =>
        update((s) => {
          const exists = s.sets.some((x) => x.id === set.id);
          return {
            ...s,
            sets: exists ? s.sets.map((x) => (x.id === set.id ? set : x)) : [set, ...s.sets],
            profile: exists ? s.profile : points(s, reward),
          };
        }),
      [update],
    ),

    deleteSet: useCallback((id: string) => update((s) => ({ ...s, sets: s.sets.filter((x) => x.id !== id) })), [update]),

    vote: useCallback(
      (setId: string, slotId: string, candId: string) =>
        update((s) => {
          let delta = 0;
          const sets = mapSet(s, setId, (set) => ({
            ...set,
            slots: set.slots.map((slot) => {
              if (slot.id !== slotId) return slot;
              return sortCandidates({
                ...slot,
                candidates: slot.candidates.map((c) => {
                  if (c.id !== candId) return c;
                  delta = c.votedByMe ? -POINTS.vote : POINTS.vote;
                  return { ...c, votes: c.votes + (c.votedByMe ? -1 : 1), votedByMe: !c.votedByMe };
                }),
              });
            }),
          }));
          return { ...s, sets, profile: points(s, delta) };
        }),
      [update],
    ),

    /** Sugere um ID num tempo: junta ao slot próximo (±30 s) ou cria um novo. */
    addId: useCallback(
      (setId: string, at: number, track: Track) =>
        update((s) => {
          const sets = mapSet(s, setId, (set) => {
            const slots = set.slots.map((x) => ({ ...x, candidates: x.candidates.map((c) => ({ ...c })) }));
            let slot = slots.find((x) => Math.abs(x.at - at) <= 30);
            if (!slot) {
              slot = { id: uid(), at, candidates: [] };
              slots.push(slot);
            }
            const c = addCandidate(slot, track, "user", 1, "você");
            if (c) c.votedByMe = true;
            return { ...set, slots: slots.map(sortCandidates).sort((a, b) => a.at - b.at) };
          });
          return { ...s, sets, profile: points(s, POINTS.addId) };
        }),
      [update],
    ),

    toggleCrate: useCallback(
      (track: Track, setId?: string, at?: number) =>
        update((s) => {
          const key = trackKey(track);
          const has = s.crate.some((c) => trackKey(c.track) === key);
          return {
            ...s,
            crate: has ? s.crate.filter((c) => trackKey(c.track) !== key) : [{ id: uid(), track, addedAt: Date.now(), setId, at }, ...s.crate],
          };
        }),
      [update],
    ),

    toggleFollow: useCallback(
      (dj: string) =>
        update((s) => {
          const f = s.profile.following;
          return { ...s, profile: { ...s.profile, following: f.includes(dj) ? f.filter((d) => d !== dj) : [...f, dj] } };
        }),
      [update],
    ),

    reset: useCallback(() => setState({ sets: seedSets(), crate: [], profile: { points: 0, following: [] } }), []),
  };
}

export type DropIdStore = ReturnType<typeof useDropId>;
