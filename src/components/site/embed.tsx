"use client";

import { useState } from "react";
import { useSite } from "./state";

const PLAYERS: [RegExp, (m: RegExpExecArray) => string, string][] = [
  [/^https:\/\/open\.spotify\.com\/(?:intl-\w+\/)?(playlist|album|track|episode|show)\/(\w+)/, (m) => `https://open.spotify.com/embed/${m[1]}/${m[2]}`, "Spotify"],
  [/^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/, (m) => `https://www.youtube-nocookie.com/embed/${m[1]}`, "YouTube"],
];

/** Leitor externo que só carrega depois de a pessoa o pedir. */
export function Embed({ url, title }: { url: string; title: string }) {
  const { t } = useSite();
  const [open, setOpen] = useState(false);
  const player = PLAYERS.flatMap(([re, build, name]) => {
    const m = re.exec(url);
    return m ? [{ src: build(m), name }] : [];
  })[0];
  if (!player) return <a href={url} target="_blank" rel="noopener" className="btn">{t("Abrir", "Open")}</a>;
  const spotify = player.name === "Spotify";
  if (open) return <iframe src={player.src} title={title} allow="encrypted-media; fullscreen; picture-in-picture" className={spotify ? "h-[352px] w-full" : "aspect-video w-full"} />;
  return (
    <div className={`tone tone-ink flex flex-col items-start justify-end gap-3 p-6 ${spotify ? "h-[352px]" : "aspect-video"}`}>
      <button type="button" onClick={() => setOpen(true)} className="btn">{spotify ? t("Ouvir no Spotify", "Listen on Spotify") : t("Ver no YouTube", "Watch on YouTube")}</button>
      <p className="quiet text-sm">{t(`Ao abrir, o ${player.name} pode guardar cookies.`, `Once opened, ${player.name} may set cookies.`)}</p>
    </div>
  );
}
