import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/store/checkout-form";
import { CheckoutHeader, StoreShell, display, label } from "@/components/store/ui";
import { findProduct, formatPrice } from "@/lib/store/catalog";
import { brand, destinations } from "@/lib/store/config";
import { paymentsAvailable } from "@/lib/store/paysuite";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: `Checkout · ${brand.name}`, description: brand.description, robots: { index: false } };

interface CheckoutPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function CheckoutPage({ searchParams }: CheckoutPageProps) {
  const { item, size } = await searchParams;
  const product = typeof item === "string" ? findProduct(item) : undefined;
  if (!product) notFound();
  const selectedSize = product.sizes?.find((option) => option === size);
  const price = formatPrice(product.price);

  return (
    <StoreShell>
      <CheckoutHeader />
      <main className="mx-auto grid max-w-6xl gap-10 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14 lg:py-12">
        <h1 className="sr-only">Checkout</h1>
        <section aria-labelledby="summary-heading" className="h-fit rounded-[16px] border border-white/20 bg-neutral-950 p-5 sm:p-6 lg:sticky lg:top-8 lg:order-2">
          <h2 id="summary-heading" className={cn(display.className, "mb-5 text-2xl uppercase leading-none")}>
            Resumo · Summary
          </h2>
          <div className="flex items-center gap-4">
            <div className="relative flex size-20 shrink-0 items-center justify-center rounded-[12px] border border-white/20 bg-black p-1.5">
              <Image src={product.image} alt={product.description} width={80} height={80} unoptimized className="h-auto max-h-full w-auto max-w-full object-contain" />
              <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-white text-xs font-bold text-black">
                <span className="sr-only">Quantidade · Quantity: </span>1
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className={cn(display.className, "text-lg uppercase leading-none")}>{product.name}</p>
              <p className="mt-1 text-sm text-neutral-400">{product.description}</p>
              {selectedSize && <p className="mt-1 text-sm text-neutral-400">Tamanho · Size: {selectedSize}</p>}
            </div>
            <p className="shrink-0 font-semibold">{price}</p>
          </div>
          <dl className="mt-6 space-y-2 border-t border-white/15 pt-5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-300">Subtotal</dt>
              <dd>{price}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-300">Envio · Shipping</dt>
              <dd className="text-neutral-300">Por destino · By destination</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t border-white/15 pt-4">
              <dt className="text-base font-semibold">Total dos artigos · Items total</dt>
              <dd className={cn(display.className, "text-3xl leading-none")}>{price}</dd>
            </div>
          </dl>
        </section>
        <CheckoutForm
          itemId={product.id}
          price={product.price}
          sizes={product.sizes}
          selectedSize={selectedSize}
          soldOut={product.soldOut ?? false}
          destinations={destinations}
          paymentsAvailable={paymentsAvailable()}
          displayClass={display.className}
          labelClass={label.className}
        />
      </main>
    </StoreShell>
  );
}
