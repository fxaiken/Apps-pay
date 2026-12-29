"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { money, tx, type Rates } from "@/lib/store/i18n";
import type { CartLine, Currency, Lang } from "@/lib/store/types";

/** Pequeno valor guardado no navegador e partilhado entre separadores. */
function persisted<T>(key: string, empty: T) {
  let cached: { raw: string | null; value: T } = { raw: null, value: empty };
  const listeners = new Set<() => void>();
  const read = (): T => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return cached.value;
    }
    if (raw !== cached.raw) {
      try {
        cached = { raw, value: raw ? (JSON.parse(raw) as T) : empty };
      } catch {
        cached = { raw, value: empty };
      }
    }
    return cached.value;
  };
  const write = (value: T) => {
    const raw = JSON.stringify(value);
    try {
      localStorage.setItem(key, raw);
      cached = { raw, value };
    } catch {
      cached = { raw: cached.raw, value };
    }
    listeners.forEach((l) => l());
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    window.addEventListener("storage", listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  };
  const use = () => useSyncExternalStore(subscribe, read, () => empty);
  return { read, write, use };
}

const bagStore = persisted<CartLine[]>("nr.bag", []);
const favStore = persisted<string[]>("nr.fav", []);
const currencyStore = persisted<Currency>("nr.currency", "MZN");
export const seenStore = persisted<string[]>("nr.seen", []);

export function cartId(): string {
  try {
    let id = localStorage.getItem("nr.cart");
    if (!id) localStorage.setItem("nr.cart", (id = crypto.randomUUID()));
    return id;
  } catch {
    return "";
  }
}

export function clearBag() {
  bagStore.write([]);
  try {
    localStorage.removeItem("nr.cart");
  } catch {
    // armazenamento indisponível
  }
}

export function track(type: "view" | "bag" | "checkout") {
  void fetch("/api/track", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, path: location.pathname, ref: document.referrer }) }).catch(() => undefined);
}

interface Site {
  lang: Lang;
  t: (pt: string, en: string) => string;
  currency: Currency;
  setCurrency: (c: Currency) => void;
  currencies: Currency[];
  price: (mzn: number) => string;
  signedIn: boolean;
  /** Perfil onde se fazem as compras enquanto não há pagamento no site; vazio se o houver. */
  instagram: string;
  bag: CartLine[];
  setBag: (items: CartLine[]) => void;
  addToBag: (line: CartLine) => void;
  bagOpen: boolean;
  setBagOpen: (open: boolean) => void;
  favs: string[];
  toggleFav: (id: string) => void;
}

const Ctx = createContext<Site | null>(null);

export function useSite(): Site {
  const site = useContext(Ctx);
  if (!site) throw new Error("useSite fora do SiteProvider");
  return site;
}

const post = (url: string, body: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

interface ProviderProps {
  lang: Lang;
  rates: Rates;
  currencies: Currency[];
  signedIn: boolean;
  instagram: string;
  children: ReactNode;
}

export function SiteProvider({ lang, rates, currencies, signedIn, instagram, children }: ProviderProps) {
  const bag = bagStore.use();
  const favs = favStore.use();
  const wanted = currencyStore.use();
  const [bagOpen, setBagOpen] = useState(false);
  // Só se oferecem moedas para as quais há uma taxa real.
  const available = useMemo(() => currencies.filter((c) => c === "MZN" || rates[c]), [currencies, rates]);
  const currency = available.includes(wanted) ? wanted : "MZN";

  useEffect(() => {
    if (!signedIn) return;
    post("/api/favorites", { add: favStore.read() })
      .then((r) => r.json() as Promise<{ ids: string[] | null }>)
      .then(({ ids }) => ids && favStore.write(ids))
      .catch(() => undefined);
  }, [signedIn]);

  // Guarda o saco no servidor (sem dados pessoais) para se medir abandono.
  useEffect(() => {
    if (!bag.length) return;
    const timer = setTimeout(() => void post("/api/cart", { id: cartId(), items: bag, lang }).catch(() => undefined), 1500);
    return () => clearTimeout(timer);
  }, [bag, lang]);

  const addToBag = useCallback((line: CartLine) => {
    const items = bagStore.read();
    const same = items.find((i) => i.sku === line.sku && i.size === line.size);
    bagStore.write(same ? items.map((i) => (i === same ? { ...i, qty: Math.min(10, i.qty + line.qty) } : i)) : [...items, line]);
    setBagOpen(true);
    track("bag");
  }, [setBagOpen]);

  const toggleFav = useCallback((id: string) => {
    const has = favStore.read().includes(id);
    favStore.write(has ? favStore.read().filter((f) => f !== id) : [id, ...favStore.read()]);
    if (signedIn) void post("/api/favorites", has ? { remove: [id] } : { add: [id] }).catch(() => undefined);
  }, [signedIn]);

  const value = useMemo<Site>(() => ({
    lang, t: tx(lang), currency, setCurrency: currencyStore.write, currencies: available, price: (mzn) => money(mzn, lang, currency, rates),
    signedIn, instagram, bag, setBag: bagStore.write, addToBag, bagOpen, setBagOpen, favs, toggleFav,
  }), [lang, currency, available, rates, signedIn, instagram, bag, addToBag, bagOpen, setBagOpen, favs, toggleFav]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
