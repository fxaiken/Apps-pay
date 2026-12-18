"use client";

import { Disc3, Library, Link2, ListMusic, Sparkles, Trophy } from "lucide-react";
import { useState } from "react";
import { useDropId } from "@/lib/dropid/store";
import { cn } from "@/lib/utils";
import { AskTab } from "./ask";
import { CrateTab } from "./crate";
import { IdentifyTab } from "./identify";
import { ImportTab } from "./importer";
import { SetsTab } from "./sets";

const TABS = [
  { id: "identificar", label: "Identificar", icon: Disc3 },
  { id: "sets", label: "Sets", icon: ListMusic },
  { id: "importar", label: "Importar", icon: Link2 },
  { id: "crate", label: "Crate", icon: Library },
  { id: "perguntar", label: "Perguntar", icon: Sparkles },
] as const;

type Tab = (typeof TABS)[number]["id"];

export function DropIdApp() {
  const store = useDropId();
  const [tab, setTab] = useState<Tab>("identificar");
  const [openSet, setOpenSet] = useState<string | null>(null);

  const goToSet = (id: string) => {
    setOpenSet(id);
    setTab("sets");
  };

  return (
    <div className="dark min-h-dvh bg-[#0b0b0d] text-white">
      <header className="sticky top-0 z-10 border-b border-white/5 bg-[#0b0b0d]/85 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3">
          <span className="grid size-8 place-items-center rounded-lg bg-lime-400 text-black">
            <Disc3 className="size-5" />
          </span>
          <div className="mr-auto leading-tight">
            <p className="font-semibold tracking-tight">DropID</p>
            <p className="text-[11px] text-white/45">IDs e tracklists de sets de DJ</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-xs text-white/70" title="Pontos por contribuir com IDs e votos">
            <Trophy className="size-3.5 text-lime-300" /> {store.profile.points} pts
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pb-28 pt-4">
        {!store.ready ? (
          <p className="py-20 text-center text-sm text-white/40">Carregando…</p>
        ) : (
          <>
            {tab === "identificar" && <IdentifyTab store={store} onOpenSet={goToSet} />}
            {tab === "sets" && <SetsTab store={store} openId={openSet} onOpen={setOpenSet} />}
            {tab === "importar" && <ImportTab store={store} onOpenSet={goToSet} />}
            {tab === "crate" && <CrateTab store={store} onOpenSet={goToSet} />}
            {tab === "perguntar" && <AskTab store={store} />}
          </>
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-white/5 bg-[#0b0b0d]/90 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto grid max-w-2xl grid-cols-5">
          {TABS.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => {
                  setTab(id);
                  if (id === "sets" && tab === "sets") setOpenSet(null);
                }}
                aria-current={tab === id ? "page" : undefined}
                className={cn("flex w-full flex-col items-center gap-0.5 py-2.5 text-[11px] transition", tab === id ? "text-lime-300" : "text-white/50 hover:text-white")}
              >
                <Icon className="size-5" />
                {label}
                {id === "crate" && store.crate.length > 0 && <span className="sr-only">({store.crate.length})</span>}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
