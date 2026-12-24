import type { Metadata } from "next";
import { Img, L } from "@/components/site/bits";
import { Cover } from "@/components/site/cover";
import { variantOut } from "@/lib/store/content";
import { pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { pageMeta } from "@/lib/store/seo";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("/archive", "The Archive");
}

export default async function ArchivePage() {
  const [lang, store] = await Promise.all([getLang(), getStore()]);
  const t = tx(lang);
  const collections = store.collections.filter((c) => c.status === "archived");
  const pieces = store.products.flatMap((p) => p.variants.filter((v) => p.status === "archived" || variantOut(p, v)).map((v) => ({ p, v })));
  const campaigns = store.docs.article.filter((a) => a.status === "live" && ["campaign", "film", "editorial"].includes(a.kind) && (!a.membersOnly || store.member));
  return (
    <div className="tone tone-white pad min-h-[80dvh] pt-10 pb-24 lg:pt-14">
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-end">
        <h1 className="bone bone-xl">THE ARCHIVE</h1>
        <p className="lead">{t("Coleções fechadas, campanhas antigas e peças que esgotaram. Já não se compram; ficam registadas.", "Closed collections, old campaigns and pieces that sold out. You can’t buy them any more; they stay on record.")}</p>
      </div>
      {collections.length > 0 && (
        <ul className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((c) => <li key={c.id}><L href={`/collections/${c.id}`} className="group block"><Cover src={c.cover} collection={c} sizes="33vw" className="shot-zoom aspect-[4/5]" /><span className="bone bone-md mt-3 block">{c.name}</span></L></li>)}
        </ul>
      )}
      {pieces.length > 0 && (
        <section className="mt-16" aria-labelledby="gone">
          <h2 id="gone" className="wide wide-md mb-5">{t("Esgotado", "Sold out")}</h2>
          {/* Folha de contacto: pequena, densa, sem preços. */}
          <ul className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-6">
            {pieces.map(({ p, v }) => (
              <li key={v.sku}>
                <L href={`/shop/${p.id}?c=${v.sku}`} className="group block">
                  <span className="relative block aspect-square bg-[#ececea]">{v.images[0] && <Img src={v.images[0].src} alt={pick(lang, v.images[0].alt)} sizes="(min-width:1024px) 16vw, 50vw" className="object-contain p-4 grayscale transition group-hover:grayscale-0" />}</span>
                  <span className="mt-2 block pb-5 text-sm">{p.name}<br /><span className="quiet">{pick(lang, v.name)}</span></span>
                </L>
              </li>
            ))}
          </ul>
        </section>
      )}
      {campaigns.length > 0 && (
        <section className="mt-16" aria-labelledby="camp">
          <h2 id="camp" className="wide wide-md mb-5">{t("Campanhas", "Campaigns")}</h2>
          <ul className="line border-b">{campaigns.map((a) => <li key={a.id} className="line border-t"><L href={`/world/${a.id}`} className="flex justify-between gap-6 py-4 hover:underline"><span className="font-semibold">{pick(lang, a.title)}</span><span className="quiet">{a.date.slice(0, 4)}</span></L></li>)}</ul>
        </section>
      )}
      {!collections.length && !pieces.length && !campaigns.length && <p className="lead mt-16">{t("Ainda não há nada no arquivo.", "Nothing in the archive yet.")}</p>}
    </div>
  );
}
