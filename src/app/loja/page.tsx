import type { Metadata } from "next";
import Image from "next/image";
import { Buy } from "@/components/store/buy";
import { Arrow, Bilingual, BrandMark, LABEL, StoreShell, display } from "@/components/store/ui";
import { formatPrice } from "@/lib/store/catalog";
import { brand, sections } from "@/lib/store/config";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: brand.name, description: brand.description };

const PILL =
  "inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-2 px-5 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 sm:px-6 sm:text-base";

export default function ShopPage() {
  return (
    <StoreShell>
      <main>
        <section className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-white px-4 text-center text-black">
          <BrandMark className="w-[min(88vw,900px)]" />
          <h1 className={cn(display.className, "text-2xl leading-tight sm:text-4xl")}>{brand.headline}</h1>
          <a href="#artigos" className={cn(LABEL, PILL, "border-black bg-black text-white hover:bg-white hover:text-black focus-visible:outline-black")}>
            <Bilingual pt="Comprar" en="Shop" />
            <Arrow to="down" className="size-5" />
          </a>
        </section>
        <div id="artigos">
          {sections.map((section, index) => (
            <section
              key={section.title}
              id={`artigos-${index}`}
              className="flex min-h-dvh flex-col items-center justify-between gap-8 border-t border-white/15 px-4 pt-24 pb-10 sm:px-12 sm:pt-28 sm:pb-12"
            >
              <h2 className={cn(display.className, "text-center text-4xl leading-tight sm:text-6xl")}>{section.title}</h2>
              <ul className="flex w-full max-w-[1280px] flex-wrap justify-center gap-x-4 gap-y-8 lg:gap-8">
                {section.products.map((product) => (
                  <li key={product.id} className="flex w-[calc(50%-8px)] max-w-[360px] flex-col border border-white/20">
                    <div className="flex h-40 w-full items-center justify-center bg-neutral-200 p-4 sm:h-72 sm:p-8">
                      <Image src={product.image} alt={product.description} width={296} height={240} unoptimized className="h-auto max-h-full w-auto max-w-full object-contain" />
                    </div>
                    <h3 className={cn(display.className, "px-3 pt-4 text-center text-lg leading-tight sm:pt-6 sm:text-2xl")}>{product.name}</h3>
                    <div className="flex w-full flex-1 flex-col items-center justify-between gap-3 p-3 sm:gap-4 sm:p-5">
                      <p className={cn(display.className, "text-xl leading-none sm:text-2xl")}>{formatPrice(product.price)}</p>
                      {product.soldOut ? (
                        <p
                          className={cn(
                            LABEL,
                            "inline-flex min-h-12 w-full flex-wrap items-center justify-center gap-x-1.5 border-2 border-white/40 px-2 py-2 text-center text-xs text-neutral-400 sm:text-sm",
                          )}
                        >
                          <Bilingual pt="Esgotado" en="Out of stock" />
                        </p>
                      ) : (
                        <Buy product={product}>
                          <Bilingual pt="Comprar" en="Buy" />
                          <span className="sr-only">: {product.name}, {product.description}</span>
                          <Arrow to="right" className="size-4 sm:size-5" />
                        </Buy>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              {index < sections.length - 1 ? (
                <a href={`#artigos-${index + 1}`} className={cn(LABEL, PILL, "border-white hover:bg-white hover:text-black focus-visible:outline-white")}>
                  <Bilingual pt="Mais artigos" en="More items" />
                  <Arrow to="down" className="size-5" />
                </a>
              ) : (
                <span aria-hidden="true" className="min-h-11" />
              )}
            </section>
          ))}
        </div>
      </main>
    </StoreShell>
  );
}
