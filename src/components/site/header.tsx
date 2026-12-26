"use client";

import { ShoppingCart } from "lucide-react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { brand } from "@/lib/store/config";
import { href } from "@/lib/store/i18n";
import type { Collection, Lang } from "@/lib/store/types";
import { cn } from "@/lib/utils";
import { BagDrawer, useDialog } from "./bag";
import { L } from "./bits";
import { Cover } from "./cover";
import { useSite } from "./state";

const NAV: [string, string][] = [["/", "HOME"], ["/shop", "SHOP"], ["/collections", "COLLECTIONS"], ["/episodes", "EPISODES"], ["/world", "NIGHTRAID WORLD"], ["/archive", "THE ARCHIVE"]];

export function Logo({ className }: { className?: string }) {
  return <Image src={brand.logo} alt={brand.mark} width={1000} height={205} unoptimized loading="eager" className={cn("h-auto invert", className)} />;
}

export function Switches({ languages, className }: { languages: Lang[]; className?: string }) {
  const { lang, t, currency, setCurrency, currencies } = useSite();
  const pathname = usePathname();
  const path = pathname.replace(/^\/en(?=\/|$)/, "") || "/";
  return (
    <div className={cn("flex flex-wrap items-center gap-x-6 gap-y-2", className)}>
      {languages.length > 1 && (
        <div role="group" aria-label={t("Língua", "Language")} className="flex gap-3">
          {languages.map((l) => (
            // Recarrega a página: a língua muda também no cabeçalho e no atributo lang.

            <a key={l} href={href(l, path)} hrefLang={l} aria-current={l === lang ? "true" : undefined} className={cn("inline-flex min-h-11 items-center", l === lang ? "font-semibold" : "link")}>
              {l === "pt" ? "Português" : "English"}
            </a>
          ))}
        </div>
      )}
      {currencies.length > 1 && (
        <label className="flex items-center gap-2">
          <span className="sr-only">{t("Moeda", "Currency")}</span>
          <select value={currency} onChange={(e) => setCurrency(e.target.value as typeof currency)} className="min-h-11 cursor-pointer bg-[var(--bg)] font-semibold">
            {currencies.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}

function SearchSheet({ open, close, assistant }: { open: boolean; close: () => void; assistant: boolean }) {
  const { t, lang } = useSite();
  const router = useRouter();
  const dialog = useDialog(open, close);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    if (!q) return;
    close();
    router.push(href(lang, `/shop?q=${encodeURIComponent(q)}`));
  }
  const examples = lang === "pt" ? ["t-shirt preta", "boné branco", "menos de 2500"] : ["black tee", "white cap", "under 2500"];
  return (
    <dialog {...dialog} aria-label={t("Pesquisa", "Search")} className="sheet tone tone-ink">
      <div className="pad flex h-full flex-col">
        <div className="flex h-[var(--bar)] items-center justify-end">
          <button type="button" onClick={close} className="link min-h-11">{t("Fechar", "Close")}</button>
        </div>
        <form onSubmit={submit} role="search" className="mx-auto mt-[12vh] w-full max-w-4xl">
          <label htmlFor="q" className="lead">{t("O que procuras?", "What are you after?")}</label>
          <div className="flex items-end gap-5">
            <input id="q" name="q" type="search" autoFocus autoComplete="off" enterKeyHint="search" className="field wide !text-[clamp(1.5rem,4.5vw,3.25rem)]" />
            <button type="submit" className="link min-h-14 font-semibold">{t("Procurar", "Search")}</button>
          </div>
          <p className="quiet mt-5 flex flex-wrap items-center gap-x-5">
            <span>{t("Escreve como falas:", "Type it like you’d say it:")}</span>
            {examples.map((e) => <L key={e} href={`/shop?q=${encodeURIComponent(e)}`} onClick={close} className="link inline-flex min-h-11 items-center">{e}</L>)}
          </p>
          {assistant && <p className="mt-8"><L href="/support#assistente" onClick={close} className="link inline-flex min-h-11 items-center">{t("Prefiro perguntar ao assistente", "I’d rather ask the assistant")}</L></p>}
        </form>
      </div>
    </dialog>
  );
}

interface HeaderProps {
  collections: Pick<Collection, "video" | "id" | "name" | "cover" | "art" | "accent" | "accent2" | "bg">[];
  languages: Lang[];
  banner?: { text: string; href: string };
  assistant: boolean;
  minimal: boolean;
}

export function Header({ collections, languages, banner, assistant, minimal }: HeaderProps) {
  const { t, bag, favs, setBagOpen, signedIn } = useSite();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [mega, setMega] = useState(false);
  const pathname = usePathname().replace(/^\/en(?=\/|$)/, "") || "/";
  const dialog = useDialog(menu, () => setMenu(false));
  const box = useRef<HTMLDivElement>(null);
  // O rato já abre o menu ao entrar: o clique logo a seguir não o pode fechar.
  const hoverAt = useRef(-Infinity);
  const count = bag.reduce((n, i) => n + i.qty, 0);

  useEffect(() => {
    if (!mega) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMega(false);
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setMega(false);
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", out);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", out);
    };
  }, [mega]);

  const active = (path: string) => (path === "/" ? pathname === "/" : pathname.startsWith(path));
  // Na página inicial em blackout só fica o essencial.
  if (minimal && pathname === "/") return <BagDrawer />;

  return (
    <div ref={box} className="tone tone-ink sticky top-0 z-40" onMouseLeave={() => setMega(false)}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3 focus:text-black">{t("Saltar para o conteúdo", "Skip to content")}</a>
      {banner && (
        <p className="tone-cream tone px-4 py-1.5 text-center text-sm">
          {banner.href ? <L href={banner.href} className="link">{banner.text}</L> : banner.text}
        </p>
      )}
      <header className="pad flex h-[var(--bar)] items-center gap-6">
        <L href="/" aria-label={`${brand.mark}, ${t("início", "home")}`} className="shrink-0" onMouseEnter={() => setMega(false)}>
          <Logo className="w-36 xl:w-40 max-[379px]:!w-[6.75rem]" />
        </L>
        <nav aria-label={t("Principal", "Main")} className="hidden flex-1 justify-center gap-6 text-[0.8125rem] font-semibold lg:flex xl:gap-8">
          {NAV.map(([path, name]) =>
            path === "/collections" ? (
              <span key={path} className="flex items-center" onPointerEnter={(e) => { if (e.pointerType !== "mouse") return; hoverAt.current = e.timeStamp; setMega(true); }}>
                <L href={path} aria-current={active(path) ? "page" : undefined} onClick={() => setMega(false)} className={cn("inline-flex min-h-11 items-center underline-offset-8 hover:underline", active(path) && "underline")}>{name}</L>
                <button type="button" aria-expanded={mega} aria-controls="mega" onClick={(e) => setMega(e.timeStamp - hoverAt.current < 600 || !mega)} className="min-h-11 min-w-7 cursor-pointer" aria-label={t("Mostrar coleções", "Show collections")}>{mega ? "−" : "+"}</button>
              </span>
            ) : (
              <L key={path} href={path} aria-current={active(path) ? "page" : undefined} onMouseEnter={() => setMega(false)} className={cn("inline-flex min-h-11 items-center underline-offset-8 hover:underline", active(path) && "underline")}>{name}</L>
            ),
          )}
        </nav>
        <div className="ml-auto flex items-center gap-4 max-[379px]:gap-2.5 text-[0.875rem] lg:ml-0 xl:gap-5">
          <button type="button" onClick={() => setSearch(true)} className="min-h-11 cursor-pointer underline-offset-4 hover:underline">{t("Procurar", "Search")}</button>
          <L href="/account" className="hidden min-h-11 items-center underline-offset-4 hover:underline lg:inline-flex">{signedIn ? t("Conta", "Account") : t("Entrar", "Sign in")}</L>
          <L href="/favorites" className="num hidden min-h-11 items-center underline-offset-4 hover:underline lg:inline-flex">{t("Favoritos", "Saved")}{favs.length > 0 && ` ${favs.length}`}</L>
          <button type="button" onClick={() => setBagOpen(true)} className="num inline-flex min-h-11 min-w-9 cursor-pointer items-center justify-center underline-offset-4 hover:underline">
            <ShoppingCart aria-hidden="true" className="size-[1.35rem] lg:hidden" strokeWidth={1.75} />
            <span className="max-lg:sr-only">{t("Carrinho", "Bag")}</span>{count > 0 && <strong key={count} className="fade ml-1.5">{count}</strong>}
          </button>
          <button type="button" onClick={() => setMenu(true)} className="min-h-11 cursor-pointer font-semibold lg:hidden">Menu</button>
        </div>
      </header>

      {mega && (
        <div id="mega" className="tone tone-ink fade line absolute inset-x-0 top-full hidden border-t lg:block">
          <ul className="pad grid grid-cols-7 gap-3 pt-5 pb-8">
            {collections.map((c) => (
              <li key={c.id}>
                <L href={`/collections/${c.id}`} onClick={() => setMega(false)} className="group block">
                  <Cover src={c.cover} collection={c} sizes="14vw" className="shot-zoom aspect-[4/5]" />
                  <span className="bone mt-3 block text-lg group-hover:underline">{c.name}</span>
                </L>
              </li>
            ))}
          </ul>
        </div>
      )}

      <dialog {...dialog} aria-label="Menu" className="sheet tone tone-ink">
        <div className="pad flex h-full flex-col overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="flex h-[var(--bar)] shrink-0 items-center justify-between">
            <Logo className="w-36" />
            <button type="button" onClick={() => setMenu(false)} className="min-h-11 font-semibold">{t("Fechar", "Close")}</button>
          </div>
          <nav aria-label="Menu" className="my-auto py-8">
            <ul>
              {NAV.map(([path, name]) => (
                <li key={path}>
                  <L href={path} onClick={() => setMenu(false)} aria-current={active(path) ? "page" : undefined} className={cn("bone block py-2.5 text-[clamp(1.75rem,9.2vw,3.5rem)]", active(path) && "opacity-55")}>{name}</L>
                </li>
              ))}
            </ul>
          </nav>
          <div className="line grid grid-cols-2 gap-x-6 border-t pt-4">
            {([[signedIn ? t("A minha conta", "My account") : t("Entrar", "Sign in"), "/account"], [t("Favoritos", "Saved"), "/favorites"], ["Members Club", "/members"], [t("Apoio", "Support"), "/support"]] as const).map(([name, path]) => (
              <L key={path} href={path} onClick={() => setMenu(false)} className="inline-flex min-h-11 items-center">{name}</L>
            ))}
          </div>
          <Switches languages={languages} className="mt-2" />
        </div>
      </dialog>
      <SearchSheet open={search} close={() => setSearch(false)} assistant={assistant} />
      <BagDrawer />
    </div>
  );
}
