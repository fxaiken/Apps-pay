"use client";

import { Download, Library } from "lucide-react";
import { isUntimed } from "@/lib/dropid/build";
import { crateToCsv, download } from "@/lib/dropid/links";
import { formatTime } from "@/lib/dropid/parse";
import type { DropIdStore } from "@/lib/dropid/store";
import { Btn, CrateButton, Empty, Pill, TrackLinks, TrackName } from "./shared";

export function CrateTab({ store, onOpenSet }: { store: DropIdStore; onOpenSet: (id: string) => void }) {
  const { crate, sets } = store;
  if (!crate.length) {
    return (
      <Empty icon={<Library className="size-10" />} title="Seu crate está vazio">
        Toque no <b>+</b> ao lado de uma faixa para guardar aqui. Depois exporte a lista para montar sua playlist ou comprar as faixas.
      </Empty>
    );
  }
  const plain = crate.map((c) => `${c.track.artist} - ${c.track.title}`).join("\n");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-white/55">{crate.length} faixa{crate.length > 1 ? "s" : ""}</p>
        <Btn variant="outline" onClick={() => navigator.clipboard.writeText(plain)}>
          Copiar lista
        </Btn>
        <Btn variant="outline" onClick={() => download("crate-dropid.csv", crateToCsv(crate, sets), "text/csv")}>
          <Download className="size-4" /> CSV
        </Btn>
      </div>
      <p className="text-xs text-white/40">
        Dica: o CSV pode ser importado no Spotify/Apple Music com ferramentas como Soundiiz ou TuneMyMusic.
      </p>
      <ul className="space-y-2">
        {crate.map((c) => {
          const set = sets.find((s) => s.id === c.setId);
          return (
            <li key={c.id} className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <div className="flex items-center gap-3">
                <TrackName track={c.track} className="flex-1" />
                {c.track.unreleased && <Pill tone="warn">não lançada</Pill>}
                <CrateButton saved onClick={() => store.toggleCrate(c.track)} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <TrackLinks track={c.track} />
                {set && (
                  <button type="button" onClick={() => onOpenSet(set.id)} className="text-xs text-white/45 hover:text-white">
                    de {set.dj}{c.at !== undefined && !isUntimed(set.slots) ? ` em ${formatTime(c.at)}` : ""}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
