import { requestTime } from "@/lib/store/content";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Img, L, PageView } from "@/components/site/bits";
import { ProductStage } from "@/components/site/product";
import { ProductTile } from "@/components/site/tile";
import { getDb, rows } from "@/lib/store/db";
import { day, money, pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { related } from "@/lib/store/search";
import { absolute, jsonLd, pageMeta } from "@/lib/store/seo";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function load(params: Props["params"]) {
  const [{ slug }, store] = await Promise.all([params, getStore()]);
  return { store, product: store.products.find((p) => p.id === slug) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { product } = await load(params);
  if (!product) return {};
  const lang = await getLang();
  return pageMeta(`/shop/${product.id}`, product.name, pick(lang, product.description) || undefined, product.variants[0]?.images[0]?.src);
}

export default async function ProductPage({ params, searchParams }: Props) {
  const [{ store, product }, lang, { c }] = await Promise.all([load(params), getLang(), searchParams]);
  if (!product || !product.variants.length) notFound();
  const t = tx(lang);
  const collection = store.collections.find((x) => x.id === product.collection);
  const reviews = (await getDb()) ? await rows("SELECT name,rating,body,photos,created_at FROM reviews WHERE product_id=? AND status='approved' ORDER BY created_at DESC LIMIT 50", [product.id]) : [];
  const average = reviews.length ? reviews.reduce((n, r) => n + Number(r.rating), 0) / reviews.length : 0;
  const initial = product.variants.find((v) => v.sku === c)?.sku ?? product.variants.find((v) => !v.soldOut)?.sku ?? product.variants[0].sku;
  const zones = store.docs.zone.filter((z) => z.active);
  const fees = zones.map((z) => z.fee);
  const details = ([[t("Tecido", "Fabric"), product.fabric], [t("Corte e modelagem", "Cut and fit"), product.fit], [t("Lavagem", "Care"), product.care]] as const).filter(([, text]) => pick(lang, text));
  const others = related(store.products, [product]);
  const opens = product.episode?.date && Date.parse(product.episode.date) > requestTime() ? t(`Abre a ${day(product.episode.date, lang, true)}, hora de Maputo.`, `Opens ${day(product.episode.date, lang, true)}, Maputo time.`) : "";

  const data = {
    "@context": "https://schema.org", "@type": "Product", name: product.name, brand: { "@type": "Brand", name: "NIGHTRAID" }, description: pick(lang, product.description) || undefined,
    image: product.variants.flatMap((v) => v.images.map((i) => absolute(i.src))),
    ...(product.price !== null && product.status === "live"
      ? { offers: product.variants.map((v) => ({ "@type": "Offer", sku: v.sku, price: product.price, priceCurrency: "MZN", url: absolute(`/shop/${product.id}?c=${v.sku}`), availability: `https://schema.org/${product.buyable && !v.soldOut ? "InStock" : "OutOfStock"}` })) }
      : {}),
    ...(reviews.length ? { aggregateRating: { "@type": "AggregateRating", ratingValue: average.toFixed(1), reviewCount: reviews.length } } : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(data)} />
      <PageView product={product.id} />
      <ProductStage product={product} initial={initial} opens={opens}>
        {pick(lang, product.description) && <div className="prose-nr whitespace-pre-line text-pretty">{pick(lang, product.description)}</div>}
        <div className="line border-b">
          {details.map(([name, text]) => (
            <details key={name} className="line border-t">
              <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between font-semibold">{name}<span aria-hidden="true">+</span></summary>
              <p className="pb-5 whitespace-pre-line">{pick(lang, text)}</p>
            </details>
          ))}
          <details className="line border-t">
            <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between font-semibold">{t("Entrega", "Delivery")}<span aria-hidden="true">+</span></summary>
            <div className="pb-5">
              {fees.length > 0 && <p>{t(`Portes entre ${money(Math.min(...fees))} e ${money(Math.max(...fees))}, conforme o destino.`, `Shipping from ${money(Math.min(...fees), "en")} to ${money(Math.max(...fees), "en")}, depending on where you are.`)}</p>}
              <p className="mt-2"><L href="/support#entregas" className="link">{t("Destinos e prazos", "Destinations and timings")}</L></p>
            </div>
          </details>
          {collection && (
            <p className="line border-t py-3.5">{t("Coleção", "Collection")} <L href={`/collections/${collection.id}`} className="link font-semibold">{collection.name}</L></p>
          )}
        </div>
      </ProductStage>

      {reviews.length > 0 && (
        <section className="tone tone-white pad py-16 lg:py-24" aria-labelledby="reviews">
          <h2 id="reviews" className="wide wide-lg">{t(`${average.toFixed(1).replace(".", ",")} em 5`, `${average.toFixed(1)} out of 5`)}</h2>
          <p className="quiet mt-2">{t(`${reviews.length} ${reviews.length === 1 ? "avaliação" : "avaliações"} de quem comprou e recebeu.`, `${reviews.length} ${reviews.length === 1 ? "review" : "reviews"} from people who bought it and got it.`)}</p>
          <ul className="mt-10 grid gap-10 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <li key={`${r.name}${r.created_at}`} className="line border-t pt-4">
                <p className="font-semibold">{String(r.name)}, {Number(r.rating)}/5</p>
                <p className="mt-2 whitespace-pre-line">{String(r.body)}</p>
                <div className="mt-3 flex gap-2">{(JSON.parse(String(r.photos || "[]")) as string[]).map((src) => <div key={src} className="relative size-28"><Img src={src} alt={t("Fotografia do cliente", "Customer photo")} sizes="112px" className="object-cover" /></div>)}</div>
                <p className="quiet mt-3 text-sm">{t("Compra verificada", "Verified purchase")}, {day(String(r.created_at), lang)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section className="tone tone-ink pad py-16 lg:py-24" aria-labelledby="related">
          <h2 id="related" className="wide wide-lg mb-8">{t("Para usar com", "Wear it with")}</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-10 lg:grid-cols-4 lg:gap-x-5">{others.map((p) => <ProductTile key={p.id} product={p} lang={lang} sizes="(min-width:1024px) 25vw, 50vw" />)}</div>
        </section>
      )}
    </>
  );
}
