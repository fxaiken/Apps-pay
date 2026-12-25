import type { Metadata } from "next";
import { Countdown, Film, Img, L, Notify, TitleFilm } from "@/components/site/bits";
import { Cover, isTitleFilm, titleFont } from "@/components/site/cover";
import { EpisodeRow, episodeCover, episodeDate, episodeLabel } from "@/components/site/episode";
import { Logo } from "@/components/site/header";
import { EditorialGrid } from "@/components/site/tile";
import { blackoutOn, heroEpisode, listed, type EpisodeView, type Store } from "@/lib/store/content";
import { ARTICLES, pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import type { Lang } from "@/lib/store/types";
import { pageMeta } from "@/lib/store/seo";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("/");
}

function Blackout({ store, lang }: { store: Store; lang: Lang }) {
  const t = tx(lang);
  const { settings } = store;
  return (
    <section className="pad flex min-h-dvh flex-col items-center justify-center gap-12 py-16 text-center">
      <h1><Logo className="w-[min(82vw,44rem)]" /></h1>
      {pick(lang, settings.blackoutText) && <p className="lead">{pick(lang, settings.blackoutText)}</p>}
      {settings.blackoutEndsAt && <Countdown to={settings.blackoutEndsAt} className="justify-center" />}
      <Notify topic="blackout" label={t("Acesso antecipado", "Early access")} className="text-left" />
      <nav aria-label={t("Apoio", "Support")} className="flex flex-wrap justify-center gap-x-6 text-sm">
        <L href="/support#track" className="link inline-flex min-h-11 items-center">{t("Seguir encomenda", "Track an order")}</L>
        <L href="/support" className="link inline-flex min-h-11 items-center">{t("Apoio", "Support")}</L>
        <L href="/account" className="link inline-flex min-h-11 items-center">{t("Conta", "Account")}</L>
      </nav>
    </section>
  );
}

function NowPlaying({ episode, lang }: { episode: EpisodeView; lang: Lang }) {
  const t = tx(lang);
  const col = episode.col;
  const video = episode.trailer || col?.video;
  const wide = episode.cover || col?.cover;
  const pair = (episode.items[0]?.variants ?? []).flatMap((v) => v.images[0] ?? []).slice(0, 2);
  // Numa coleção de fundo escuro, as peças pretas só se veem sobre a cor dela.
  const dark = pair.length > 0 && parseInt(col?.bg.slice(1, 3) ?? "ff", 16) < 0x40;
  const style = { "--bg": dark ? `color-mix(in srgb, ${col?.accent} 68%, #000)` : col?.bg, "--fg": col?.fg } as React.CSSProperties;
  const full = Boolean(video || wide);
  const actions = (
    <div className="flex flex-wrap gap-3">
      <L href={`/episodes/${episode.id}`} className="btn">{episode.items.length ? "SHOP THE DROP" : t("QUERO SER AVISADO", "GET NOTIFIED")}</L>
      {col && <L href={`/collections/${col.id}`} className="btn btn-ghost">EXPLORE THE COLLECTION</L>}
    </div>
  );
  if (col && isTitleFilm(col.video)) {
    return (
      <section className="tone embers relative overflow-hidden" style={{ "--bg": col.bg, "--fg": col.fg } as React.CSSProperties} aria-labelledby="now">
        <p className="pad pt-6 font-semibold lg:absolute">NOW PLAYING</p>
        <div className="grid lg:min-h-[calc(100svh-var(--bar))] lg:grid-cols-[1.35fr_1fr] lg:grid-rows-[1fr_auto_1fr]">
          <h1 id="now" className="sr-only">{col.name}</h1>
          <TitleFilm src={col.video} className="lg:row-start-2" />
          {pair.length > 0 && (
            <div className="relative h-[34svh] lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:h-auto">
              {pair.map((shot, i) => (
                <div key={shot.src} className={i ? "absolute top-[12%] right-0 h-[88%] w-[62%] lg:top-[38%] lg:right-[-4%] lg:h-[58%] lg:w-[84%]" : "absolute top-0 left-0 h-[88%] w-[62%] lg:top-[4%] lg:left-[-6%] lg:h-[58%] lg:w-[84%]"}><Img src={shot.src} alt={pick(lang, shot.alt)} eager sizes="(min-width:1024px) 36vw, 62vw" className="object-contain" /></div>
              ))}
            </div>
          )}
          <div className="pad flex flex-col gap-4 pt-4 pb-8 lg:row-start-3 lg:pt-6 lg:pb-10 lg:pl-[max(var(--pad),4.3vw)]">
            <p>{episodeLabel(episode, lang)}: {pick(lang, episode.title)}</p>
            <p className="wide wide-md">{pick(lang, col.tagline)}</p>
            {actions}
            <p className="sr-only">{t("Data", "Date")}: {episodeDate(episode, lang)}</p>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="tone relative overflow-hidden" style={full ? undefined : style} aria-labelledby="now">
      {video ? (
        <Film src={video} poster={wide} className="absolute inset-0 size-full object-cover" />
      ) : wide ? (
        <Img src={wide} alt="" eager className="object-cover" />
      ) : pair.length ? (
        <div className="absolute inset-x-0 top-9 h-[calc(100%-20.5rem)] lg:inset-y-0 lg:right-0 lg:left-[30%] lg:h-full">
          {pair.map((shot, i) => (
            <div key={shot.src} className={i ? "absolute top-[14%] right-[-14%] h-[88%] w-[78%] lg:top-[16%] lg:right-[-5%] lg:h-[84%] lg:w-[66%]" : "absolute top-0 left-[-14%] h-[88%] w-[78%] lg:top-[-2%] lg:left-0 lg:h-[84%] lg:w-[66%]"}><Img src={shot.src} alt={pick(lang, shot.alt)} eager sizes="(min-width:1024px) 48vw, 80vw" className="object-contain" /></div>
          ))}
        </div>
      ) : (
        <Cover collection={col} className="!absolute inset-0 opacity-40" />
      )}
      {full && <div className="absolute inset-0 bg-black/35" />}
      <div className="pad relative flex min-h-[calc(100svh-var(--bar))] flex-col justify-between pt-6 pb-8 lg:pb-10">
        <p className="font-semibold">NOW PLAYING</p>
        <div className={pair.length && !full ? "-mx-[var(--pad)] -mb-8 bg-[var(--bg)] px-[var(--pad)] pt-6 pb-8 lg:m-0 lg:max-w-none lg:bg-transparent lg:p-0" : ""}>
          <p className="lg:mb-2">{episodeLabel(episode, lang)}: {pick(lang, episode.title)}</p>
          <h1 id="now" className={dark ? "bone bone-xl lg:max-w-[42vw]" : "bone bone-xl"}>{col?.name ?? pick(lang, episode.title)}</h1>
          <div className="mt-4 flex flex-col gap-6 lg:mt-6 lg:max-w-[31vw]">
            <p className="lead">{pick(lang, col?.tagline)}</p>
            {actions}
            <p className="sr-only">{t("Data", "Date")}: {episodeDate(episode, lang)}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default async function HomePage() {
  const [lang, store] = await Promise.all([getLang(), getStore()]);
  const t = tx(lang);
  if (blackoutOn(store.settings)) return <Blackout store={store} lang={lang} />;

  const hero = heroEpisode(store);
  const next = store.episodes.find((e) => e.id === store.settings.nextEpisode && e.state !== "available" && e.state !== "soldout") ?? store.episodes.find((e) => e.state === "soon" && e.id !== hero?.id);
  const latest = listed(store.products).slice(0, 5);
  const archived = store.products.filter((p) => p.status === "archived" || p.soldOut);
  const past = store.collections.filter((c) => c.status === "archived");
  const stories = store.docs.article.filter((a) => a.status === "live" && (!a.membersOnly || store.member)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const worlds = store.collections.filter((c) => c.id !== hero?.collection && pick(lang, c.story));

  return (
    <>
      {hero && <NowPlaying episode={hero} lang={lang} />}

      <section className="tone tone-ink pad py-20 lg:py-28" aria-labelledby="episodes">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
          <h2 id="episodes" className="bone bone-lg">THE EPISODES</h2>
          <L href="/episodes" className="link inline-flex min-h-11 items-center">{t("Ver todos os episódios", "See every episode")}</L>
        </div>
        <ul>{store.episodes.slice(0, 5).map((e) => <EpisodeRow key={e.id} episode={e} lang={lang} />)}</ul>
      </section>

      {latest.length > 0 && (
        <section className="tone tone-cream pad py-20 lg:py-28" aria-labelledby="latest">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
            <h2 id="latest" className="bone bone-lg">LATEST RELEASES</h2>
            <L href="/shop" className="link inline-flex min-h-11 items-center">{t("Ver a loja toda", "See the whole shop")}</L>
          </div>
          <EditorialGrid products={latest} lang={lang} />
        </section>
      )}

      <section className="tone tone-ink py-20 lg:py-28" aria-labelledby="world">
        <div className="pad mb-10 grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-end">
          <h2 id="world" className="bone bone-lg">NIGHTRAID WORLD</h2>
          <p className="lead quiet">{t("As histórias de onde a roupa vem.", "The stories the clothes come from.")} <L href="/world" className="link">{t("Entrar", "Go in")}</L></p>
        </div>
        {stories.length > 0 ? (
          <ul className="pad grid gap-x-5 gap-y-10 md:grid-cols-3">
            {stories.map((a) => (
              <li key={a.id}>
                <L href={`/world/${a.id}`} className="group block">
                  <Cover src={a.cover} collection={store.collections.find((c) => c.id === a.collection)} sizes="(min-width:768px) 33vw, 100vw" className="shot-zoom aspect-[4/5]" />
                  <p className="quiet mt-3 text-sm">{pick(lang, ARTICLES[a.kind])}</p>
                  <h3 className="wide wide-md group-hover:underline">{pick(lang, a.title)}</h3>
                </L>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="snap gap-3 px-[var(--pad)] [scroll-padding-inline:var(--pad)]" tabIndex={0} aria-label={t("Histórias das coleções", "Collection stories")}>
            {worlds.map((c) => (
              <li key={c.id} className="w-[min(78vw,26rem)]">
                <L href={`/collections/${c.id}`} className="group block">
                  <Cover src={c.cover} collection={c} sizes="420px" className="shot-zoom aspect-[4/5]" />
                  <h3 className={`${titleFont(c, "md")} mt-4 group-hover:underline`}>{c.name}</h3>
                  <p className="quiet mt-1 pr-6">{pick(lang, c.tagline)}</p>
                </L>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="tone tone-white" aria-labelledby="archive">
        <L href="/archive" className="pad group grid gap-6 py-14 lg:grid-cols-[2fr_1fr] lg:items-end lg:py-20">
          <h2 id="archive" className="bone bone-lg group-hover:underline">THE ARCHIVE</h2>
          <p className="lead">
            {archived.length || past.length
              ? t(`O que já passou por aqui. ${archived.map((p) => p.name).concat(past.map((c) => c.name)).slice(0, 4).join(", ")}.`, `What’s been through here. ${archived.map((p) => p.name).concat(past.map((c) => c.name)).slice(0, 4).join(", ")}.`)
              : t("O que esgota não volta à loja. Fica aqui.", "What sells out doesn’t go back in the shop. It ends up here.")}
          </p>
        </L>
      </section>

      {next && (
        <section className="tone relative overflow-hidden" style={{ "--bg": "#060606", "--fg": "#f4f1ea" } as React.CSSProperties} aria-labelledby="next">
          <div className="grid lg:grid-cols-2">
            <Cover src={episodeCover(next)} collection={next.col} sizes="(min-width:1024px) 50vw, 100vw" className="aspect-[4/5] max-h-[90svh] w-full lg:aspect-auto lg:min-h-[44rem]" />
            <div className="pad flex flex-col justify-between gap-14 py-14 lg:py-20">
              <h2 id="next" className="font-semibold">COMING NEXT</h2>
              <div>
                <p>{next.col?.name}, {episodeLabel(next, lang)}</p>
                <p className={`${titleFont(next.col, "lg")} mt-2`}>{pick(lang, next.title)}</p>
                {next.date ? <Countdown to={next.date} className="mt-8" /> : <p className="lead quiet mt-4">{t("Ainda sem data. Quem está na lista sabe primeiro.", "No date yet. The list hears first.")}</p>}
              </div>
              <Notify topic={`episode:${next.id}`} />
            </div>
          </div>
        </section>
      )}
    </>
  );
}
