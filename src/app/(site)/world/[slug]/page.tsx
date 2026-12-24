import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Img, L, Share } from "@/components/site/bits";
import { Embed } from "@/components/site/embed";
import { ARTICLES, day, pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { pageMeta } from "@/lib/store/seo";
import { cn } from "@/lib/utils";

interface Props {
  params: Promise<{ slug: string }>;
}

async function load(params: Props["params"]) {
  const [{ slug }, store] = await Promise.all([params, getStore()]);
  return { store, article: store.docs.article.find((a) => a.id === slug && a.status === "live") };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ article: a }, lang] = await Promise.all([load(params), getLang()]);
  return a ? pageMeta(`/world/${a.id}`, pick(lang, a.title), pick(lang, a.intro), a.cover) : {};
}

export default async function ArticlePage({ params }: Props) {
  const [{ store, article: a }, lang] = await Promise.all([load(params), getLang()]);
  if (!a) notFound();
  const t = tx(lang);
  const locked = a.membersOnly && !store.member;
  const collection = store.collections.find((c) => c.id === a.collection);
  const title = pick(lang, a.title);
  return (
    <article className="tone tone-cream pb-24">
      {a.cover && <div className="shot h-[min(82svh,56rem)]"><Img src={a.cover} alt="" eager className="object-cover" /></div>}
      <header className="pad mx-auto max-w-5xl pt-12 pb-10">
        <p className="quiet">{pick(lang, ARTICLES[a.kind])}{a.date && `, ${day(a.date, lang)}`}</p>
        <h1 className="wide mt-2 text-[clamp(2rem,6vw,5rem)]">{title}</h1>
        <p className="lead mt-5 max-w-2xl">{pick(lang, a.intro)}</p>
      </header>
      {locked ? (
        <div className="pad mx-auto flex max-w-5xl flex-col items-start gap-5">
          <p className="lead">{t("O resto desta história é para membros.", "The rest of this story is for members.")}</p>
          <L href="/account/login" className="btn">{t("Entrar ou criar conta", "Sign in or join")}</L>
        </div>
      ) : (
        <>
          {a.embed && <div className="pad mx-auto mb-12 max-w-5xl"><Embed url={a.embed} title={title} /></div>}
          <div className="pad lead prose-nr mx-auto max-w-3xl">{pick(lang, a.body).split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>
          {a.images.length > 0 && (
            <div className="mt-14 grid gap-1 sm:grid-cols-2">
              {a.images.map((s, i) => <figure key={s.src} className={cn("shot reveal aspect-[4/5]", i % 3 === 0 && "sm:col-span-2 sm:aspect-[16/9]")}><Img src={s.src} alt={pick(lang, s.alt)} className="object-cover" /></figure>)}
            </div>
          )}
        </>
      )}
      <footer className="pad mx-auto mt-14 flex max-w-5xl flex-wrap gap-6"><Share title={title} />{collection && <L href={`/collections/${collection.id}`} className="link inline-flex min-h-11 items-center">{collection.name}</L>}<L href="/world" className="link inline-flex min-h-11 items-center">NIGHTRAID World</L></footer>
    </article>
  );
}
