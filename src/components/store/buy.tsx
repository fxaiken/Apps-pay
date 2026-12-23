"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { checkoutHref } from "@/lib/store/catalog";
import type { Product } from "@/lib/store/config";

export function Buy({ product, children }: { product: Product; children: React.ReactNode }) {
  const router = useRouter();
  const [size, setSize] = useState("");
  const [warning, setWarning] = useState(false);
  const warningId = useId();

  function buy() {
    if (product.sizes && !size) return setWarning(true);
    router.push(checkoutHref(product.id, size));
  }

  return (
    <>
      {product.sizes && (
        <fieldset className="flex flex-col items-center gap-1.5">
          <legend className="sr-only">Tamanho · Size: {product.name}</legend>
          <div className="flex flex-wrap justify-center gap-1.5">
            {product.sizes.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={size === option}
                onClick={() => {
                  setSize(option);
                  setWarning(false);
                }}
                className={cn(
                  "min-h-11 min-w-11 border-2 px-2 text-sm font-extrabold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                  size === option ? "border-white bg-white text-black" : "border-white/70 bg-black/60 text-white hover:border-white",
                )}
              >
                {option}
              </button>
            ))}
          </div>
          <p id={warningId} aria-live="polite" className="min-h-4 text-center text-xs text-neutral-300">
            {warning && "Escolha um tamanho · Choose a size"}
          </p>
        </fieldset>
      )}
      <button
        type="button"
        onClick={buy}
        aria-describedby={product.sizes ? warningId : undefined}
        className="inline-flex min-h-12 w-full items-center justify-center gap-1.5 whitespace-nowrap bg-white px-3 py-2 text-xs font-extrabold uppercase leading-none tracking-wide text-black transition-colors hover:bg-black hover:text-white hover:ring-2 hover:ring-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:gap-2 sm:text-sm"
      >
        {children}
      </button>
    </>
  );
}
