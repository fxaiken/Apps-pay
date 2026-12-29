import type { EpisodeView } from "@/lib/store/content";
import { day, pick, tx } from "@/lib/store/i18n";
import type { Lang } from "@/lib/store/types";
import { cn } from "@/lib/utils";
import { L } from "./bits";
import { Cover, titleFont } from "./cover";

export const episodeLabel = (e: { kind: string; number: string }, lang: Lang) =>
  e.kind === "special" ? tx(lang)("Episódio especial", "Special episode") : `${tx(lang)("Episódio", "Episode")} ${e.number}`;

export function stateLabel(e: EpisodeView, lang: Lang): string {
  const t = tx(lang);
  return { soon: t("Brevemente", "Coming soon"), members: t("Aberto a membros", "Open to members"), available: t("Disponível", "Available"), soldout: t("Esgotado", "Sold out") }[e.state];
}

/** Um episódio que já abriu sem data marcada não promete uma: fica vazio. */
export const episodeDate = (e: EpisodeView, lang: Lang) => (e.date ? day(e.date, lang) : e.state === "soon" ? tx(lang)("Data por anunciar", "Date to be announced") : "");

/** Capa própria; senão a fotografia de um artigo já revelado; senão o cartaz da coleção. */
export const episodeCover = (e: EpisodeView) => e.cover || e.items[0]?.variants[0]?.images[0]?.src || "";

/** Uma linha de episódio, como numa lista de reprodução: capa, número, título, data e estado. */
export function EpisodeRow({ episode, lang, own }: { episode: EpisodeView; lang: Lang; own?: boolean }) {
  const cover = episodeCover(episode);
  return (
    <li className="line border-t last:border-b">
      <L href={`/episodes/${episode.id}`} className="group grid grid-cols-[5.5rem_1fr] items-center gap-x-4 py-4 sm:grid-cols-[9rem_1fr_auto] sm:gap-x-8 lg:grid-cols-[11rem_1fr_22rem_9rem]">
        <Cover src={cover} collection={episode.col} own={own} sizes="176px" className="shot-zoom aspect-square" />
        <div className="min-w-0">
          <p className="quiet text-sm">{[episode.col?.name, episodeLabel(episode, lang)].filter(Boolean).join(", ")}</p>
          <h3 className={cn(titleFont(own ? episode.col : undefined, "md"), "mt-1 group-hover:underline")}>{pick(lang, episode.title)}</h3>
          <p className="quiet mt-1 text-sm sm:hidden">{[episodeDate(episode, lang), stateLabel(episode, lang)].filter(Boolean).join(". ")}</p>
        </div>
        <p className="quiet hidden lg:block">{pick(lang, episode.description)}</p>
        <p className="hidden text-right text-sm sm:block">
          <span className={cn("block font-semibold", episode.state === "soldout" && "line-through")}>{stateLabel(episode, lang)}</span>
          <span className="quiet">{episodeDate(episode, lang)}</span>
        </p>
      </L>
    </li>
  );
}
