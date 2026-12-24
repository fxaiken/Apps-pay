import type { Metadata } from "next";
import { FavoritesGrid } from "@/components/site/favorites";
import { L } from "@/components/site/bits";
import { tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLang()) === "pt" ? "Favoritos" : "Saved", robots: { index: false } };
}

export default async function FavoritesPage() {
  const [lang, store] = await Promise.all([getLang(), getStore()]);
  const t = tx(lang);
  return (
    <div className="tone tone-cream pad min-h-[80dvh] pt-10 pb-24 lg:pt-14">
      <h1 className="wide wide-lg mb-2">{t("Favoritos", "Saved")}</h1>
      {!store.member && <p className="quiet mb-8">{t("Ficam guardados neste navegador.", "They’re kept in this browser.")} <L href="/account/login" className="link">{t("Entra para os teres em todo o lado", "Sign in to have them everywhere")}</L></p>}
      <FavoritesGrid products={store.products} />
    </div>
  );
}
