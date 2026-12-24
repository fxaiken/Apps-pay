"use client";

import type { ProductView } from "@/lib/store/content";
import { L, useMounted } from "./bits";
import { useSite } from "./state";
import { ProductTile } from "./tile";

export function FavoritesGrid({ products }: { products: ProductView[] }) {
  const { favs, lang, t } = useSite();
  const mounted = useMounted();
  const shown = favs.flatMap((id) => products.find((p) => p.id === id) ?? []);
  if (!mounted) return <p className="quiet">{t("A carregar…", "Loading…")}</p>;
  if (!shown.length) {
    return (
      <div className="flex flex-col items-start gap-6">
        <p className="lead">{t("Guarda uma peça e ela fica aqui à espera.", "Save a piece and it’ll be waiting here.")}</p>
        <L href="/shop" className="btn">{t("Ir à loja", "Go to the shop")}</L>
      </div>
    );
  }
  return <div className="grid grid-cols-2 gap-x-3 gap-y-10 lg:grid-cols-3 lg:gap-x-5">{shown.map((p) => <ProductTile key={p.id} product={p} lang={lang} />)}</div>;
}
