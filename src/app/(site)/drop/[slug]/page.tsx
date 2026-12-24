import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Countdown, Img, L, Notify } from "@/components/site/bits";
import { EditorialGrid } from "@/components/site/tile";
import { pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { pageMeta } from "@/lib/store/seo";

interface Props {
  params: Promise<{ slug: string }>;
}

async function load(params: Props["params"]) {
  const [{ slug }, store] = await Promise.all([params, getStore()]);
  const now = Date.now();
  const page = store.docs.landing.find((l) => l.id === slug && l.status === "live" && (!l.endsAt || Date.parse(l.endsAt) > now));
  return { store, page, waiting: Boolean(page?.startsAt && Date.parse(page.startsAt) > now) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ page }, lang] = await Promise.all([load(params), getLang()]);
  return page ? pageMeta(`/drop/${page.id}`, pick(lang, page.title), pick(lang, page.body), page.cover) : {};
}

/** Página de campanha: antes da hora é uma lista de espera, depois é a montra. */
export default async function DropPage({ params }: Props) {
  const [{ store, page, waiting }, lang] = await Promise.all([load(params), getLang()]);
  if (!page) notFound();
  const t = tx(lang);
  const episode = store.episodes.find((e) => e.id === page.episode);
  const products = waiting ? [] : page.products.flatMap((id) => store.products.find((p) => p.id === id) ?? []);
  return (
    <>
      <header className="relative flex min-h-[calc(100svh-var(--bar))] flex-col justify-end">
        {page.cover && <><Img src={page.cover} alt="" eager className="object-cover" /><div className="absolute inset-0 bg-black/45" /></>}
        <div className="pad relative pb-12">
          <h1 className="bone bone-xl">{pick(lang, page.title)}</h1>
          {pick(lang, page.body) && <p className="lead mt-5 max-w-xl whitespace-pre-line">{pick(lang, page.body)}</p>}
          {waiting ? <><Countdown to={page.startsAt} className="mt-8" /><Notify topic={episode ? `episode:${episode.id}` : "newsletter"} className="mt-8" /></> : episode && <L href={`/episodes/${episode.id}`} className="btn mt-8">{t("Ver o episódio", "See the episode")}</L>}
        </div>
      </header>
      {products.length > 0 && <section className="tone tone-cream pad py-16 lg:py-24"><h2 className="sr-only">{t("Peças", "Pieces")}</h2><EditorialGrid products={products} lang={lang} /></section>}
    </>
  );
}
