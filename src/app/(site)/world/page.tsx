import type { Metadata } from "next";
import { Img, L } from "@/components/site/bits";
import { Cover, plain } from "@/components/site/cover";
import { ARTICLES, day, fit, pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { pageMeta } from "@/lib/store/seo";
import type { ArticleKind } from "@/lib/store/types";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("/world", "NIGHTRAID World");
}

export default async function WorldPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const [lang, store, { kind }] = await Promise.all([getLang(), getStore(), searchParams]);
  const t = tx(lang);
  const all = store.docs.article.filter((a) => a.status === "live").sort((a, b) => b.date.localeCompare(a.date));
  const kinds = [...new Set(all.map((a) => a.kind))];
  const shown = kind ? all.filter((a) => a.kind === (kind as ArticleKind)) : all;
  const photo = store.products.find((p) => p.variants.some((v) => v.images.some((i) => !i.src.endsWith(".svg"))));
  const feature = photo && plain(store.collections.find((c) => c.id === photo.collection));
  const rest = store.collections.filter((c) => c.id !== feature?.id && pick(lang, c.story));
  return (
    <div className="tone tone-cream">
      <header className="pad line border-b pt-10 pb-6 lg:pt-14">
        <h1 className="bone text-[clamp(2.3rem,9.4vw,10.5rem)]">NIGHTRAID WORLD</h1>
        {kinds.length > 1 && (
          <nav aria-label={t("Secções", "Sections")} className="mt-6 flex flex-wrap gap-x-6">
            <L href="/world" aria-current={!kind ? "true" : undefined} className={cn("inline-flex min-h-11 items-center", kind ? "link" : "font-semibold")}>{t("Tudo", "All")}</L>
            {kinds.map((k) => <L key={k} href={`/world?kind=${k}`} aria-current={kind === k ? "true" : undefined} className={cn("inline-flex min-h-11 items-center", kind === k ? "font-semibold" : "link")}>{pick(lang, ARTICLES[k])}</L>)}
          </nav>
        )}
      </header>

      {shown.length > 0 && (
        <ul className="pad grid gap-x-5 gap-y-14 py-12 lg:grid-cols-12 lg:py-16">
          {shown.map((a, i) => (
            <li key={a.id} className={i % 5 === 0 ? "lg:col-span-8" : "lg:col-span-4"}>
              <L href={`/world/${a.id}`} className="group block">
                <Cover src={a.cover} collection={store.collections.find((c) => c.id === a.collection)} eager={i === 0} sizes="(min-width:1024px) 66vw, 100vw" className={cn("shot-zoom reveal", i % 5 === 0 ? "aspect-[16/10]" : "aspect-[4/5]")} />
                <p className="quiet mt-3 text-sm">{pick(lang, ARTICLES[a.kind])}{a.date && `, ${day(a.date, lang)}`}{a.membersOnly && `. ${t("Só para membros", "Members only")}`}</p>
                <h2 className={cn("wide mt-1 group-hover:underline", i % 5 === 0 ? "wide-lg" : "wide-md")}>{pick(lang, a.title)}</h2>
                <p className="mt-2 max-w-xl">{pick(lang, a.intro)}</p>
              </L>
            </li>
          ))}
        </ul>
      )}

      {!kind && feature && photo && (
        <article className="grid lg:grid-cols-2">
          <div className="grid grid-cols-2 gap-px">
            {photo.variants.flatMap((v) => v.images).slice(0, 4).map((s, i) => <div key={s.src} className="shot aspect-square lg:aspect-auto lg:min-h-[24rem]" style={{ background: [feature.accent, feature.accent2, "#e4dccb", "#cfc6b2"][i] }}><Img src={s.src} alt={pick(lang, s.alt)} eager={i < 2 && !shown.length} sizes="(min-width:1024px) 25vw, 50vw" className={fit(s)} /></div>)}
          </div>
          <div className="pad flex flex-col justify-center gap-6 py-14 lg:py-24">
            <h2 className="wide wide-lg">{pick(lang, feature.tagline)}</h2>
            <div className="lead prose-nr max-w-xl">{pick(lang, feature.story).split("\n\n").map((p) => <p key={p}>{p}</p>)}</div>
            <p><L href={`/collections/${feature.id}`} className="btn">{feature.name}</L></p>
          </div>
        </article>
      )}
      {!kind && (
        <section className="tone tone-ink" aria-label={pick(lang, ARTICLES.story)}>
          {rest.map((c) => (
            <L key={c.id} href={`/collections/${c.id}`} className="pad line group grid gap-x-8 gap-y-3 border-t py-10 lg:grid-cols-12 lg:py-14">
              <h2 className="bone bone-md group-hover:underline lg:col-span-4">{c.name}</h2>
              <p className="lead lg:col-span-6">{pick(lang, c.story).split("\n\n")[0]}</p>
              <Cover src={c.cover} collection={c} sizes="200px" className="hidden aspect-[4/5] w-36 justify-self-end lg:col-span-2 lg:block" />
            </L>
          ))}
        </section>
      )}
    </div>
  );
}
