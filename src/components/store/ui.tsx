import Image from "next/image";
import Link from "next/link";
import localFont from "next/font/local";
import { cn } from "@/lib/utils";
import { brand } from "@/lib/store/config";

/** Letra no estilo do logótipo. Só tem maiúsculas; gerada por scripts/build-nightraid-font.py. */
export const display = localFont({ src: "../../fonts/nightraid.woff2", weight: "400", display: "swap" });

/** Texto dos botões. */
export const LABEL = "font-extrabold uppercase leading-none tracking-wide";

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
  return <div className="min-h-dvh bg-black font-[family-name:var(--font-geist-sans)] text-white [color-scheme:dark]">{children}</div>;
}

export function BrandMark({ className }: { className?: string }) {
  return <Image src={brand.logo} alt={brand.name} width={1000} height={205} unoptimized priority className={cn("h-auto", className)} />;
}

export function CheckoutHeader() {
  return (
    <header className="bg-white text-black">
      <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-5 py-5 sm:px-8">
        <Link
          href="/loja#artigos"
          aria-label="Voltar · Back"
          className={cn(
            LABEL,
            "inline-flex min-h-11 items-center gap-2 justify-self-start border-2 border-black px-3 text-xs transition-colors hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black sm:px-4",
          )}
        >
          <Arrow to="left" className="size-4" />
          <span className="hidden items-center gap-2 sm:inline-flex">
            <Bilingual pt="Voltar" en="Back" />
          </span>
        </Link>
        <Link href="/loja" aria-label={`${brand.name} · Loja · Shop`} className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black">
          <BrandMark className="w-48 sm:w-64" />
        </Link>
      </div>
    </header>
  );
}
