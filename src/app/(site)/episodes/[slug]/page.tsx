import { requestTime } from "@/lib/store/content";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Countdown, Film, Img, L, Notify, Share, TitleFilm } from "@/components/site/bits";
import { Cover, isTitleFilm, titleFont } from "@/components/site/cover";
import { episodeCover, episodeDate, episodeLabel, stateLabel } from "@/components/site/episode";
import { EditorialGrid } from "@/components/site/tile";
import { day, pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { pageMeta } from "@/lib/store/seo";

interface Props {
  params: Promise<{ slug: string }>;
}

async function load(params: Props["params"]) {
  const [{ slug }, store] = await Promise.all([params, getStore()]);
  return { store, episode: store.episodes.find((e) => e.id === slug) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ episode: e }, lang] = await Promise.all([load(params), getLang()]);
  if (!e) return {};
  return { ...(await pageMeta(`/episodes/${e.id}`, `${pick(lang, e.title)}, ${e.col?.name ?? "NIGHTRAID"}`, pick(lang, e.description), episodeCover(e))), ...(e.secret ? { robots: { index: false } } : {}) };
}

export default async function EpisodePage({ params }: Props) {
  const [{ store, episode: e }, lang] = await Promise.all([load(params), getLang()]);
  if (!e) notFound();
  const t = tx(lang);
  const now = requestTime();
  const siblings = store.episodes.filter((x) => x.collection === e.collection);
  const next = siblings[siblings.indexOf(e) + 1];
  const early = e.membersAt && e.state === "soon" && Date.parse(e.membersAt) > now ? e.membersAt : "";
  const style = { "--bg": e.col?.bg, "--fg": e.col?.fg } as React.CSSProperties;
  return (
    <div className="tone" style={style}>
      <header className={`grid lg:min-h-[calc(100svh-var(--bar))] lg:grid-cols-2 ${isTitleFilm(e.trailer) ? "embers embers-start" : ""}`}>
        {isTitleFilm(e.trailer) ? (
          <div className="relative flex flex-col justify-center pt-4 pb-8">
            <TitleFilm src={e.trailer} />
            {e.items.length > 0 && (
              <div className="relative mx-auto grid w-full max-w-3xl grid-cols-2 px-[var(--pad)]">
                {e.items.flatMap((p) => p.variants[0]?.images[0] ?? []).slice(0, 2).map((s) => <div key={s.src} className="relative aspect-square"><Img src={s.src} alt={pick(lang, s.alt)} eager sizes="(min-width:1024px) 25vw, 50vw" className="object-contain" /></div>)}
              </div>
            )}
          </div>
        ) : e.trailer ? (
          <div className="relative min-h-[60svh]"><Film src={e.trailer} poster={episodeCover(e)} className="absolute inset-0 size-full object-cover" /></div>
        ) : (
          <Cover src={episodeCover(e)} collection={e.col} own eager sizes="(min-width:1024px) 50vw, 100vw" className="aspect-square lg:aspect-auto" />
        )}
        <div className="pad flex flex-col justify-between gap-12 py-10 lg:py-14">
          <div className="flex items-start justify-between gap-6">
            <p>{e.col && <><L href={`/collections/${e.col.id}`} className="link">{e.col.name}</L><br /></>}{episodeLabel(e, lang)}</p>
            <p className="text-right"><strong>{stateLabel(e, lang)}</strong><br />{episodeDate(e, lang)}</p>
          </div>
          <div>
            <h1 className={titleFont(e.col, "lg")}>{pick(lang, e.title)}</h1>
            {pick(lang, e.description) && <p className="lead mt-5 max-w-lg whitespace-pre-line">{pick(lang, e.description)}</p>}
            {e.date && Date.parse(e.date) > now && <Countdown to={e.date} className="mt-8" />}
            {early && <p className="mt-5">{t(`Membros entram a ${day(early, lang, true)}.`, `Members get in on ${day(early, lang, true)}.`)} <L href="/members" className="link">Members Club</L></p>}
            {e.state === "members" && !store.member && <p className="lead mt-6">{t("Já abriu para membros.", "Already open to members.")} <L href="/account/login" className="link">{t("Entrar", "Sign in")}</L></p>}
          </div>
          <div>
            {e.items.some((p) => p.buyable) ? <a href="#pecas" className="btn">SHOP THE DROP</a> : e.state === "soldout" ? <p className="lead">{t("Este episódio esgotou.", "This episode has sold out.")}</p> : <Notify topic={`episode:${e.id}`} />}
            <div className="mt-3"><Share title={`${e.col?.name ?? ""} ${pick(lang, e.title)}`} /></div>
          </div>
        </div>
      </header>
      {(e.items.length > 0 || (e.concealed && e.state === "soon")) && (
        <section id="pecas" className="pad scroll-mt-20 py-16 lg:py-24" aria-labelledby="pieces">
          <h2 id="pieces" className="wide wide-lg mb-8">{t("Neste episódio", "In this episode")}</h2>
          {e.items.length > 0 ? <EditorialGrid products={e.items} lang={lang} /> : <p className="lead max-w-xl">{t("As peças só se mostram quando o episódio abrir.", "The pieces stay under wraps until the episode opens.")}</p>}
        </section>
      )}
      {next && (
        <L href={`/episodes/${next.id}`} className="tone tone-ink group block">
          <span className="pad flex flex-col gap-2 py-12"><span className="quiet">{t("Próximo", "Next")}: {episodeLabel(next, lang)}</span><span className={`${titleFont(next.col, "lg")} group-hover:underline`}>{pick(lang, next.title)}</span></span>
        </L>
      )}
    </div>
  );
}
