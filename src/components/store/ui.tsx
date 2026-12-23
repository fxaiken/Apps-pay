import Image from "next/image";
import Link from "next/link";
import { Baloo_2, Modak } from "next/font/google";
import { cn } from "@/lib/utils";
import { brand } from "@/lib/store/config";

export const display = Modak({ weight: "400", subsets: ["latin", "latin-ext"] });
export const label = Baloo_2({ weight: "800", subsets: ["latin", "latin-ext"] });

const ARROWS = {
  left: "M20 12H4M11 19l-7-7 7-7",
  right: "M4 12h16M13 5l7 7-7 7",
  down: "M12 4v16M5 13l7 7 7-7",
};

export function Arrow({ to, className }: { to: keyof typeof ARROWS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("shrink-0", className)} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ARROWS[to]} />
    </svg>
  );
}

/** Texto em português e inglês separado por um ponto. */
export function Bilingual({ pt, en }: { pt: string; en: string }) {
  return (
    <>
      <span lang="pt">{pt}</span>
      <span aria-hidden="true">·</span>
      <span lang="en">{en}</span>
    </>
  );
}

export function StoreShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-black font-[-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,'Helvetica_Neue','Noto_Sans',Arial,sans-serif] text-white [color-scheme:dark]">
      {children}
    </div>
  );
}

export function BrandMark({ className }: { className?: string }) {
  if (brand.logo) {
    return <Image src={brand.logo} alt={brand.name} width={240} height={142} unoptimized className={cn("h-auto w-24 sm:w-28", className)} />;
  }
  return <span className={cn(display.className, "block text-3xl uppercase leading-none sm:text-4xl", className)}>{brand.name}</span>;
}

export function CheckoutHeader() {
  return (
    <header className="border-b border-white/15">
      <div className="mx-auto flex min-h-[89px] max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:min-h-[99px] sm:px-8">
        <Link href="/loja#artigos" aria-label={`${brand.name} · Voltar à loja · Back to the shop`} className="rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
          <BrandMark />
        </Link>
        <Link
          href="/loja#artigos"
          className={cn(
            label.className,
            "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 border-white px-4 text-sm uppercase leading-none tracking-wide transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white",
          )}
        >
          <Arrow to="left" className="size-4" />
          <Bilingual pt="Voltar" en="Back" />
        </Link>
      </div>
    </header>
  );
}
