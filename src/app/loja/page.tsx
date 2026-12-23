import type { Metadata } from "next";
import Image from "next/image";
import { Buy } from "@/components/store/buy";
import { Arrow, Bilingual, BrandMark, StoreShell, display, label } from "@/components/store/ui";
import { formatPrice } from "@/lib/store/catalog";
import { brand, sections } from "@/lib/store/config";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: brand.name, description: brand.description };

const PILL =
  "inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-2 border-white bg-black px-5 py-2 text-[15px] uppercase leading-none tracking-wide text-white shadow-[0_0_18px_rgb(255_255_255/0.45)] transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:px-6 sm:text-xl";

export default function ShopPage() {
  return (
    <StoreShell>
      <main>
        <section className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
          <BrandMark className={brand.logo ? "w-[min(80vw,440px)] sm:w-[min(80vw,440px)]" : "text-6xl sm:text-8xl"} />
          <h1 className={cn(display.className, "text-3xl uppercase leading-none sm:text-5xl")}>{brand.headline}</h1>
          <a href="#artigos" className={cn(label.className, PILL)}>
            <Bilingual pt="Comprar" en="Shop" />
            <Arrow to="down" className="size-6" />
          </a>
        </section>
        <div id="artigos">
          {sections.map((section, index) => (
            <section
              key={section.title}
              id={`artigos-${index}`}
              className="flex min-h-dvh flex-col items-center justify-between gap-8 border-t border-white/15 px-4 pt-24 pb-10 sm:px-12 sm:pt-28 sm:pb-12"
            >
              <h2 className={cn(display.className, "text-center text-4xl uppercase leading-none sm:text-[44px]")}>{section.title}</h2>
              <ul className="flex w-full max-w-[1280px] flex-wrap justify-center gap-x-4 gap-y-8 lg:gap-8">
                {section.products.map((product) => (
                  <li key={product.id} className="flex w-[calc(50%-8px)] max-w-[296px] flex-col items-center gap-3 sm:gap-4">
                    <div className="flex h-32 w-full items-center justify-center sm:h-60">
                      <Image src={product.image} alt={product.description} width={296} height={240} unoptimized className="h-auto max-h-full w-auto max-w-full object-contain" />
                    </div>
                    <h3 className={cn(display.className, "text-center text-base uppercase leading-none sm:text-[22px]")}>{product.name}</h3>
                    <div className="flex w-full flex-col items-center gap-2 sm:gap-3">
                      <p className={cn(display.className, "text-xl leading-none sm:text-3xl")}>{formatPrice(product.price)}</p>
                      {product.soldOut ? (
                        <p
                          className={cn(
                            label.className,
                            "inline-flex min-h-11 w-full max-w-60 flex-wrap items-center justify-center gap-x-1.5 rounded-full border-2 border-white/70 bg-black/60 px-2 py-2 text-center text-[13px] uppercase leading-none tracking-wide sm:min-h-12 sm:text-[17px]",
                          )}
                        >
                          <Bilingual pt="Esgotado" en="Out of stock" />
                        </p>
                      ) : (
                        <Buy product={product} labelClass={label.className}>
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
                <a href={`#artigos-${index + 1}`} className={cn(label.className, PILL)}>
                  <Bilingual pt="Mais artigos" en="More items" />
                  <Arrow to="down" className="size-6" />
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
