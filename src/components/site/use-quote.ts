"use client";

import { useEffect, useState } from "react";
import type { Quote } from "@/lib/store/quote";
import type { CartLine, Lang } from "@/lib/store/types";

export type BagQuote = Quote & { suggestions: { id: string; name: string; price: number | null; image: string }[] };

/** Preços e disponibilidade reais, vindos do servidor, para os artigos pedidos. */
export function useQuote(items: CartLine[], lang: Lang, options: { promo?: string; country?: string; region?: string; active?: boolean } = {}) {
  const { promo = "", country = "", region = "", active = true } = options;
  const [result, setResult] = useState<{ key: string; quote: BagQuote | null }>({ key: "", quote: null });
  const body = JSON.stringify({ items, lang, promo, country, region });
  const run = active && items.length > 0;
  useEffect(() => {
    if (!run) return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      fetch("/api/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body, signal: stop.signal })
        .then((r) => (r.ok ? (r.json() as Promise<BagQuote>) : Promise.reject(new Error(String(r.status)))))
        .then((quote) => setResult({ key: body, quote }))
        .catch(() => {
          if (!stop.signal.aborted) setResult({ key: body, quote: null });
        });
    }, 120);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [body, run]);
  return { quote: run ? result.quote : null, loading: run && result.key !== body, failed: run && result.key === body && !result.quote };
}
