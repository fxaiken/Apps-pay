import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Film, Img, L, Notify, TitleFilm } from "@/components/site/bits";
import { Cover, isTitleFilm, plain } from "@/components/site/cover";
import { EpisodeRow } from "@/components/site/episode";
import { EditorialGrid } from "@/components/site/tile";
import type { Store } from "@/lib/store/content";
import { fit, href, pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { pageMeta } from "@/lib/store/seo";
import type { Collection, Lang, Shot } from "@/lib/store/types";
import { cn } from "@/lib/utils";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [store, lang] = await Promise.all([getStore(), getLang()]);
  const c = store.collections.find((x) => x.id === slug);
  return c ? pageMeta(`/collections/${c.id}`, c.name, `${pick(lang, c.tagline)} ${pick(lang, c.story)}`, c.cover) : {};
}

/** Cada universo abre à sua maneira. */
function Opening({ c, lang, shots }: { c: Collection; lang: Lang; shots: Shot[] }) {
  const tagline = pick(lang, c.tagline);
  const media = c.video ? <Film src={c.video} poster={c.cover} className="absolute inset-0 size-full object-cover" /> : null;

  if (isTitleFilm(c.video)) {
    return (
      <header className="embers flex min-h-[54svh] flex-col justify-center overflow-hidden py-8 lg:min-h-[calc(100svh-var(--bar))]">
        <h1 className="sr-only">{c.name}</h1>
        <TitleFilm src={c.video} className="mx-auto w-full max-w-[calc((100svh-var(--bar)-9rem)*2)]" />
        <p className="wide wide-md pad mt-8 text-center">{tagline}</p>
      </header>
    );
  }
  if (c.art === "champion") {
    return (
      <header className="relative overflow-hidden">
        {media ?? <Cover src={c.cover} collection={c} own eager className="!absolute inset-0" />}
        <div className="pad relative flex min-h-[calc(92svh-var(--bar))] flex-col justify-end pb-10">
          <h1 className="w-fit bg-[var(--fg)] px-[0.25em] py-[0.12em] text-[clamp(2.4rem,10vw,10.5rem)] leading-[0.92] font-black tracking-[-0.045em] text-[var(--bg)] [font-stretch:125%]"><span className="block -skew-x-6">WORLD</span><span className="block -skew-x-6">CHAMPION</span></h1>
          <p className="lead mt-5 w-fit max-w-xl bg-[var(--bg)] px-4 py-2 font-semibold">{tagline}</p>
        </div>
      </header>
    );
  }
  if (c.art === "paradise" && shots.length) {
    // Provas de contacto de uma câmara de bolso: molduras brancas, alinhamento imperfeito.
    return (
      <header className="pad grid items-end gap-10 pt-10 pb-14 lg:min-h-[calc(100svh-var(--bar))] lg:grid-cols-12 lg:gap-6 lg:pt-14">
        <div className="lg:col-span-5 lg:pb-6">
          <h1 className="bone bone-xl lg:relative lg:z-10 lg:w-max">{c.name}</h1>
          <p className="lead mt-5 max-w-sm">{tagline}</p>
        </div>
        <ul className="grid grid-cols-2 gap-3 lg:col-span-7 lg:gap-4">
          {[...shots.slice(2, 4), ...shots.slice(0, 2)].map((s, i) => (
            <li key={s.src} className={cn("bg-white p-2 pb-8 lg:p-3 lg:pb-12", i % 2 && "translate-y-6")}>
              <div className="shot aspect-square" style={{ background: [c.accent, c.accent2, "#e4dccb", "#cfc6b2"][i] }}><Img src={s.src} alt={pick(lang, s.alt)} eager={i < 2} sizes="(min-width:1024px) 28vw, 45vw" className={fit(s)} /></div>
            </li>
          ))}
        </ul>
      </header>
    );
  }
  if (c.art === "bunny" || c.art === "girlsbunny") {
    // Um cartão de sócio em tamanho gigante.
    return (
      <header className="pad flex min-h-[calc(96svh-var(--bar))] items-center py-10">
        <div className="mx-auto grid w-full max-w-7xl border-2 border-[var(--fg)] md:grid-cols-[1fr_1.35fr]">
          <div className="relative min-h-[42svh] md:min-h-[68svh]">{media ?? <Cover src={c.cover} collection={c} own eager sizes="(min-width:768px) 45vw, 100vw" className="!absolute inset-0" />}</div>
          <div className="flex flex-col justify-between gap-12 border-t-2 border-[var(--fg)] p-6 md:border-t-0 md:border-l-2 lg:p-10">
            <p className="lead max-w-sm">{tagline}</p>
            <h1 className="bone text-[clamp(2.5rem,8.4vw,8rem)]">{c.name}</h1>
          </div>
        </div>
      </header>
    );
  }
  if (c.art === "girls") {
    return (
      <header className="grid lg:min-h-[calc(100svh-var(--bar))] lg:grid-cols-2">
        <div className="pad flex flex-col justify-between gap-16 py-10 lg:py-14"><p className="lead max-w-xs">{tagline}</p><h1 className="bone text-[clamp(4rem,17vw,16rem)] lg:relative lg:z-10 lg:w-max">{c.name}</h1></div>
        <div className="relative min-h-[70svh]">{media ?? <Cover src={c.cover} collection={c} own eager sizes="(min-width:1024px) 50vw, 100vw" className="!absolute inset-0" />}</div>
      </header>
    );
  }
  return (
    <header className="relative overflow-hidden">
      {media ?? <Cover src={c.cover} collection={c} own eager className="!absolute inset-0" />}
      <div className="pad relative flex min-h-[calc(100svh-var(--bar))] flex-col justify-end pb-10">
        {/* Uma placa da cor da coleção garante leitura sobre qualquer imagem. */}
        <div className="-mx-[var(--pad)] -mb-10 bg-[var(--bg)] px-[var(--pad)] pt-6 pb-10 lg:mr-auto lg:w-fit lg:pr-14">
          <h1 className="bone bone-xl">{c.name}</h1>
          <p className="lead mt-3">{tagline}</p>
        </div>
      </div>
    </header>
  );
}

function extras(store: Store, c: Collection) {
  const products = store.products.filter((p) => p.collection === c.id || (c.art === "special" && store.episodes.some((e) => e.kind === "special" && e.products.includes(p.id))));
  const episodes = store.episodes.filter((e) => e.collection === c.id || (c.art === "special" && e.kind === "special"));
  return { products, episodes };
}

export default async function CollectionPage({ params }: Props) {
  const [{ slug }, lang, store] = await Promise.all([params, getLang(), getStore()]);
  if (slug === "the-archive") redirect(href(lang, "/archive"));
  const c = store.collections.find((x) => x.id === slug);
  if (!c) notFound();
  const t = tx(lang);
  const { products, episodes } = extras(store, c);
  const shots = c.gallery.length ? c.gallery : products.flatMap((p) => p.variants.flatMap((v) => v.images)).filter((s) => !s.src.endsWith(".svg"));
  const next = episodes.find((e) => e.state === "soon");
  const [lead, ...rest] = pick(lang, c.story).split("\n\n");
  const others = store.collections.filter((x) => x.id !== c.id);
  const after = plain(others[store.collections.indexOf(c) % others.length]);

  return (
    <div className="tone" style={{ "--bg": c.bg, "--fg": c.fg, colorScheme: "normal" } as React.CSSProperties}>
      <Opening c={c} lang={lang} shots={shots} />
      {lead && (
        <section className="pad grid gap-8 py-20 lg:grid-cols-12 lg:py-32">
          <p className="wide wide-lg lg:col-span-8">{lead}</p>
          {rest.length > 0 && <div className="lead prose-nr lg:col-span-4 lg:col-start-9 lg:self-end">{rest.map((p) => <p key={p}>{p}</p>)}</div>}
        </section>
      )}
      {products.length > 0 && <section className="pad pb-20 lg:pb-28" aria-label={t("Peças", "Pieces")}><h2 className="sr-only">{t("Peças", "Pieces")}</h2><EditorialGrid products={products} lang={lang} /></section>}
      {c.gallery.length > 0 && c.art !== "paradise" && (
        <section className="grid gap-1 pb-20 sm:grid-cols-2" aria-label={t("Fotografias", "Photographs")}>
          {c.gallery.map((s, i) => <div key={s.src} className={cn("shot reveal aspect-[4/5]", i % 3 === 0 && "sm:col-span-2 sm:aspect-[16/9]")}><Img src={s.src} alt={pick(lang, s.alt)} className="object-cover" /></div>)}
        </section>
      )}
      {episodes.length > 0 && (
        <section className="pad pb-20 lg:pb-28" aria-labelledby="eps">
          <h2 id="eps" className="wide wide-md mb-6">{c.season ? `${t("Temporada", "Season")} ${c.season}` : t("Episódios", "Episodes")}</h2>
          <ul>{episodes.map((e) => <EpisodeRow key={e.id} episode={e} lang={lang} own={e.collection === c.id} />)}</ul>
        </section>
      )}
      {!products.some((p) => p.buyable) && (
        <section className="pad pb-20 lg:pb-28">
          {next ? <Notify topic={`episode:${next.id}`} /> : <Notify topic="newsletter" label={t("Avisem-me quando houver novidades", "Tell me when there’s news")} />}
        </section>
      )}
      {after && (
        <L href={`/collections/${after.id}`} className="tone group block" style={{ "--bg": after.bg, "--fg": after.fg } as React.CSSProperties}>
          <span className="pad flex flex-col gap-2 py-12 lg:py-16"><span>{t("A seguir", "Up next")}</span><span className="bone bone-lg group-hover:underline">{after.name}</span></span>
        </L>
      )}
    </div>
  );
}
