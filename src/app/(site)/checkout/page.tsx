import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Checkout } from "@/components/site/checkout";
import { getUser } from "@/lib/store/auth";
import { rows } from "@/lib/store/db";
import { instagramProfile } from "@/lib/store/instagram";
import { mailReady } from "@/lib/store/mail";
import { paymentsAvailable } from "@/lib/store/paysuite";
import { findSku } from "@/lib/store/quote";
import { getLang, getStore } from "@/lib/store/request";
import type { Address } from "@/lib/store/types";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** /checkout usa o carrinho; /checkout?item=<sku>&size=<tamanho> compra um só artigo (links do Instagram). */
export default async function CheckoutPage({ searchParams }: Props) {
  const [params, store, user, lang] = await Promise.all([searchParams, getStore(), getUser(), getLang()]);
  const get = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : "");
  const item = get("item");
  const found = item ? findSku(store.products, item) : undefined;
  if (item && !found) notFound();
  const sizes = found?.product.sizes ?? [];
  const size = sizes.includes(get("size")) ? get("size") : "";
  const addresses = user ? (await rows("SELECT data FROM addresses WHERE user_id=?", [user.id])).map((r) => JSON.parse(String(r.data)) as Address) : [];
  const t = (pt: string, en: string) => (lang === "pt" ? pt : en);
  return (
    <div className="tone tone-cream pad pt-8 pb-24 lg:pt-14">
      <h1 className="wide wide-lg mb-8">Checkout</h1>
      {found && sizes.length > 0 && !size ? (
        // Link antigo sem tamanho: escolhe-se aqui antes de continuar.
        <form className="max-w-md">
          <input type="hidden" name="item" value={item} />{get("qty") && <input type="hidden" name="qty" value={get("qty")} />}
          <fieldset><legend className="lead mb-4">{t("Escolhe o tamanho", "Choose a size")}: {found.product.name}</legend>
            <div className="flex flex-wrap gap-2">{sizes.map((s) => <button key={s} type="submit" name="size" value={s} className="chip min-w-14 justify-center">{s}</button>)}</div>
          </fieldset>
        </form>
      ) : (
        <Checkout direct={found ? { sku: item, size, qty: Math.min(10, Math.max(1, Math.floor(Number(get("qty"))) || 1)) } : null} restore={get("cart")} initialPromo={get("promo")} zones={store.docs.zone.filter((z) => z.active)} payments={paymentsAvailable() ? "paysuite" : instagramProfile(store.settings.instagram) ? "instagram" : null} reminders={mailReady()} email={user?.email ?? ""} addresses={addresses} />
      )}
    </div>
  );
}
