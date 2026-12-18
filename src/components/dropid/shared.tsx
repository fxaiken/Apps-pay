"use client";

import { Check, ExternalLink, Plus } from "lucide-react";
import { searchLinks } from "@/lib/dropid/links";
import type { Track } from "@/lib/dropid/types";
import { cn } from "@/lib/utils";

export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-2xl border border-white/10 bg-white/[0.03] p-4", className)}>{children}</section>;
}

export function Pill({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "accent" | "warn" }) {
  const tones = {
    muted: "bg-white/10 text-white/70",
    accent: "bg-lime-400/15 text-lime-300",
    warn: "bg-amber-400/15 text-amber-300",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", tones[tone])}>{children}</span>;
}

export function Btn({
  className,
  variant = "ghost",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline" }) {
  const variants = {
    primary: "bg-lime-400 text-black hover:bg-lime-300 disabled:bg-lime-400/40",
    ghost: "text-white/80 hover:bg-white/10",
    outline: "border border-white/15 text-white/90 hover:bg-white/10",
  };
  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Field(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-lime-400/60 focus:outline-none",
        props.className,
      )}
    />
  );
}

export function TrackName({ track, className }: { track: Track; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className={cn("truncate font-medium", track.unreleased && track.title === "ID" ? "text-white/50" : "text-white")}>
        {track.title}
      </p>
      <p className="truncate text-sm text-white/55">
        {track.artist}
        {track.label && <span className="text-white/35"> · {track.label}</span>}
      </p>
    </div>
  );
}

/** Botões para ouvir/salvar a faixa nas plataformas. */
export function TrackLinks({ track }: { track: Track }) {
  if (track.unreleased && track.title === "ID") return null;
  const l = searchLinks(track);
  const items: [string, string][] = [
    ["Spotify", l.spotify],
    ["Apple Music", l.appleMusic],
    ["SoundCloud", l.soundcloud],
    ["Beatport", l.beatport],
  ];
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(([name, href]) => (
        <a
          key={name}
          href={href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-xs text-white/70 hover:bg-white/10 hover:text-white"
        >
          {name} <ExternalLink className="size-3" />
        </a>
      ))}
    </div>
  );
}

export function CrateButton({ saved, onClick }: { saved: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={saved ? "Tirar do crate" : "Salvar no crate"}
      title={saved ? "No seu crate" : "Salvar no crate"}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full border transition",
        saved ? "border-lime-400 bg-lime-400 text-black" : "border-white/15 text-white/70 hover:border-white/40 hover:text-white",
      )}
    >
      {saved ? <Check className="size-4" /> : <Plus className="size-4" />}
    </button>
  );
}

export function Empty({ icon, title, children }: { icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center">
      <div className="text-white/30">{icon}</div>
      <p className="font-medium text-white/80">{title}</p>
      {children && <div className="max-w-sm text-sm text-white/50">{children}</div>}
    </div>
  );
}
