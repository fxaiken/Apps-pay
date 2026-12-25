import type { Metadata } from "next";
import { L, Notify } from "@/components/site/bits";
import { ShopFilters } from "@/components/site/filters";
import { ProductTile } from "@/components/site/tile";
import { listed, stockKey } from "@/lib/store/content";
import { TYPES, pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { searchProducts } from "@/lib/store/search";
import { pageMeta } from "@/lib/store/seo";

type Params = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: Params }): Promise<Metadata> {
  const filtered = Object.keys(await searchParams).length > 0;
  return { ...(await pageMeta("/shop", (await getLang()) === "pt" ? "Loja" : "Shop")), ...(filtered ? { robots: { index: false } } : {}) };
}

export default async function ShopPage({ searchParams }: { searchParams: Params }) {
  const [lang, store, raw] = await Promise.all([getLang(), getStore(), searchParams]);
  const t = tx(lang);
  const get = (key: string) => (typeof raw[key] === "string" ? (raw[key] as string) : "");
  const [q, type, collection, color, size, sort, stock] = ["q", "type", "collection", "color", "size", "sort", "stock"].map(get);
  const all = listed(store.products);

  if (!all.length) {
    return (
      <div className="tone tone-cream pad flex min-h-[80dvh] flex-col justify-between gap-16 pt-10 pb-16 lg:pt-14">
        <h1 className="bone bone-lg">SHOP</h1>
        <div className="grid gap-10 lg:grid-cols-2 lg:items-end">
          <div className="flex flex-col items-start gap-6">
            <p className="wide wide-lg">{t("De momento não há peças à venda.", "Nothing is on sale right now.")}</p>
            <L href="/episodes" className="btn">{t("Ver os episódios", "See the episodes")}</L>
          </div>
          <Notify topic="newsletter" label={t("Avisem-me quando houver novidades", "Tell me when there’s news")} />
        </div>
      </div>
    );
  }

  let found = q ? searchProducts(all, store.collections, q) : all;
  if (type) found = found.filter((p) => p.type === type);
  if (collection) found = found.filter((p) => p.collection === collection);
  if (color) found = found.filter((p) => p.variants.some((v) => v.name.pt === color));
  if (size) found = found.filter((p) => p.sizes.includes(size) && p.variants.some((v) => !v.soldOut && p.stock[stockKey(v.sku, size)] !== 0));
  if (stock) found = found.filter((p) => p.buyable);
  if (sort === "up" || sort === "down") {
    const last = sort === "up" ? Infinity : -Infinity;
    found = [...found].sort((a, b) => ((a.price ?? last) - (b.price ?? last)) * (sort === "up" ? 1 : -1));
  }

  const uniq = (list: string[]) => [...new Set(list)];
  const colors = uniq(all.flatMap((p) => p.variants.map((v) => v.name.pt)));
  const groups = [
    { key: "type", label: t("Peça", "Type"), options: uniq(all.map((p) => p.type)).map((v) => ({ value: v, label: pick(lang, TYPES[v]) })) },
    { key: "collection", label: t("Coleção", "Collection"), options: store.collections.filter((c) => all.some((p) => p.collection === c.id)).map((c) => ({ value: c.id, label: c.name })) },
    { key: "color", label: t("Cor", "Colour"), options: colors.map((v) => ({ value: v, label: pick(lang, all.flatMap((p) => p.variants).find((x) => x.name.pt === v)?.name) })) },
    { key: "size", label: t("Tamanho", "Size"), options: uniq(all.flatMap((p) => p.sizes)).map((v) => ({ value: v, label: v })) },
  ];

  return (
    <div className="tone tone-cream pad min-h-[80dvh] pt-10 pb-24 lg:pt-14">
      <h1 className={q ? "wide wide-lg" : "bone bone-lg"}>{q ? t(`“${q}”`, `“${q}”`) : "SHOP"}</h1>
      <ShopFilters groups={groups} current={{ q, type, collection, color, size, sort, stock }} count={found.length} />
      {found.length ? (
        <><h2 className="sr-only">{t("Peças", "Pieces")}</h2><div className="grid grid-cols-2 gap-x-3 gap-y-10 lg:grid-cols-3 lg:gap-x-5 lg:gap-y-16">
          {found.map((p, i) => <ProductTile key={p.id} product={p} lang={lang} eager={i < 2} />)}
        </div></>
      ) : (
        <div className="flex max-w-xl flex-col items-start gap-6 py-12">
          <p className="lead">{t("Não há nada assim na loja. Experimenta tirar um filtro ou procurar só pela peça.", "Nothing like that in the shop. Try removing a filter, or search for just the item.")}</p>
          <L href="/shop" className="btn">{t("Ver tudo", "See everything")}</L>
        </div>
      )}
    </div>
  );
}
