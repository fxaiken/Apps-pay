import type { Metadata } from "next";
import { L } from "@/components/site/bits";
import { EpisodeRow } from "@/components/site/episode";
import { pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { pageMeta } from "@/lib/store/seo";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("/episodes", (await getLang()) === "pt" ? "Episódios" : "Episodes");
}

export default async function EpisodesPage() {
  const [lang, store] = await Promise.all([getLang(), getStore()]);
  const t = tx(lang);
  const groups = store.collections.map((c) => ({ c, list: store.episodes.filter((e) => e.collection === c.id) })).filter((g) => g.list.length);
  const loose = store.episodes.filter((e) => !groups.some((g) => g.c.id === e.collection));
  return (
    <div className="pad pt-10 pb-24 lg:pt-14">
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-end">
        <h1 className="bone bone-xl">THE EPISODES</h1>
        <p className="lead quiet">{t("Cada lançamento é um episódio. Uns têm data marcada. Outros aparecem sem avisar.", "Every release is an episode. Some have a date. Others turn up unannounced.")}</p>
      </div>
      {groups.map(({ c, list }) => (
        <section key={c.id} className="mt-16 lg:mt-24" aria-labelledby={c.id}>
          <h2 id={c.id} className="wide wide-md mb-5">
            {c.season && `${t("Temporada", "Season")} ${c.season}: `}<L href={`/collections/${c.id}`} className="hover:underline">{c.name}</L>
            <span className="quiet mt-1 block text-base font-normal tracking-normal [font-stretch:106%]">{pick(lang, c.tagline)}</span>
          </h2>
          <ul>{list.map((e) => <EpisodeRow key={e.id} episode={e} lang={lang} />)}</ul>
        </section>
      ))}
      {loose.length > 0 && <ul className="mt-16">{loose.map((e) => <EpisodeRow key={e.id} episode={e} lang={lang} />)}</ul>}
    </div>
  );
}
