import type { ProductView } from "@/lib/store/content";
import { fit, pick } from "@/lib/store/i18n";
import type { Lang } from "@/lib/store/types";
import { cn } from "@/lib/utils";
import { FavButton, Img, L, Price } from "./bits";

export function ProductTile({ product, lang, className, sizes = "(min-width:1024px) 33vw, 50vw", large, eager }: { product: ProductView; lang: Lang; className?: string; sizes?: string; large?: boolean; eager?: boolean }) {
  const pt = lang === "pt";
  const variant = product.variants.find((v) => !v.soldOut) ?? product.variants[0];
  const [first, second] = variant?.images ?? [];
  const note = product.status === "archived" ? (pt ? "Arquivo" : "Archive") : product.soldOut ? (pt ? "Esgotado" : "Sold out") : !product.buyable ? (pt ? "Brevemente" : "Coming soon") : "";
  return (
    <article className={cn("group flex flex-col", className)}>
      <L href={`/shop/${product.id}`} className={cn("block", large && "flex-1")}>
        <div className={cn("shot reveal bg-[#e4dccb]", large ? "h-full min-h-[22rem] max-lg:aspect-square max-lg:min-h-0" : "aspect-[4/5]")}>
          {first && <Img src={first.src} alt={pick(lang, first.alt)} sizes={sizes} eager={eager} className={cn(fit(first), second && "group-hover:opacity-0")} />}
          {second && <Img src={second.src} alt="" sizes={sizes} className={cn(fit(second), "opacity-0 group-hover:opacity-100")} />}
        </div>
      </L>
      <div className={cn("flex items-start justify-between gap-4 pt-3", !large && "max-sm:flex-col max-sm:gap-0")}>
        <div>
          <h3 className="font-semibold leading-tight"><L href={`/shop/${product.id}`}>{product.name}</L></h3>
          <p className="mt-0.5"><Price mzn={product.price} was={product.compareAt} /></p>
          <p className="quiet text-sm">
            {[note, product.variants.length > 2 ? `${product.variants.length} ${pt ? "cores" : "colours"}` : product.variants.map((v) => pick(lang, v.name)).join(", ")].filter(Boolean).join(". ")}
          </p>
        </div>
        <FavButton id={product.id} name={product.name} className={cn("-mt-2.5 text-sm", !large && "max-sm:mt-0")} />
      </div>
    </article>
  );
}

/** Grelha com ritmo: a primeira peça manda, as outras acompanham. */
export function EditorialGrid({ products, lang }: { products: ProductView[]; lang: Lang }) {
  const lead = products.length >= 3;
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-10 lg:grid-cols-4 lg:gap-x-5">
      {products.map((p, i) => (
        <ProductTile key={p.id} product={p} lang={lang} large={lead && i === 0} className={cn(lead && i === 0 && "col-span-2", !lead && "lg:col-span-2")} sizes={lead && i > 0 ? "(min-width:1024px) 25vw, 50vw" : "(min-width:1024px) 50vw, 100vw"} />
      ))}
    </div>
  );
}
