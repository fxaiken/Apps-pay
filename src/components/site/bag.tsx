"use client";

import { useEffect, useRef, useState } from "react";
import type { PromoError, QuoteLine } from "@/lib/store/quote";
import { InstagramBuy } from "./instagram";
import { useSite } from "./state";
import { Img, L, Stepper } from "./bits";
import { useQuote } from "./use-quote";

/** Diálogo nativo: foco preso, Escape e leitores de ecrã tratados pelo navegador. */
export function useDialog(open: boolean, close: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);
  return { ref, onClose: close, onClick: (e: React.MouseEvent) => e.target === ref.current && close() };
}

export function promoText(error: PromoError | "", minimum: string, t: (pt: string, en: string) => string): string {
  switch (error) {
    case "UNKNOWN": return t("Este código não existe.", "This code doesn’t exist.");
    case "EXPIRED": return t("Este código não está ativo.", "This code isn’t active.");
    case "USED": return t("Este código já foi todo usado.", "This code has been fully used.");
    case "MINIMUM": return t(`Este código pede um mínimo de ${minimum}.`, `This code needs a minimum of ${minimum}.`);
    default: return "";
  }
}

export function PromoField({ value, onApply, error }: { value: string; onApply: (code: string) => void; error: string }) {
  const { t } = useSite();
  const [code, setCode] = useState(value);
  const apply = () => onApply(code.trim().toUpperCase());
  return (
    <div>
      <label className="text-sm" htmlFor="promo">{t("Código promocional", "Promo code")}</label>
      <div className="flex items-end gap-4">
        <input id="promo" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} autoComplete="off" autoCapitalize="characters" className="field min-w-0 flex-1 uppercase" />
        <button type="button" onClick={apply} className="link min-h-12 font-semibold">{t("Aplicar", "Apply")}</button>
      </div>
      <p role="status" className="mt-1 min-h-5 text-sm">{error}</p>
    </div>
  );
}

function Line({ line }: { line: QuoteLine }) {
  const { t, price, bag, setBag, setBagOpen } = useSite();
  const same = (i: { sku: string; size: string }) => i.sku === line.sku && i.size === line.size;
  // O que está no carrinho manda; a resposta do servidor chega um instante depois.
  const qty = bag.find(same)?.qty ?? line.qty;
  const set = (next: number) => setBag(next < 1 ? bag.filter((i) => !same(i)) : bag.map((i) => (same(i) ? { ...i, qty: next } : i)));
  return (
    <li className="line flex gap-4 border-b py-5">
      <L href={`/shop/${line.id}?c=${line.sku}`} aria-label={line.name} onClick={() => setBagOpen(false)} className="relative block size-28 shrink-0 bg-[#e4dccb]">
        <Img src={line.image} alt="" sizes="112px" className="object-contain p-1.5" />
      </L>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap justify-between gap-x-3">
          <p className="font-semibold leading-tight">{line.name}</p>
          <p className="num shrink-0">{price(line.price * qty)}</p>
        </div>
        <p className="quiet text-sm">{[line.color, line.size].filter(Boolean).join(", ")}</p>
        {qty > 1 && <p className="quiet num text-sm">{t(`${price(line.price)} cada`, `${price(line.price)} each`)}</p>}
        {line.max > 0 && line.max === qty && <p className="quiet text-sm">{t("É a quantidade máxima.", "That’s the most you can get.")}</p>}
        {line.max < qty && (
          <p role="alert" className="mt-1 text-sm font-semibold text-[#b3261e]">
            {line.max === 0 ? t("Já não está disponível. Retira para continuares.", "No longer available. Remove it to continue.") : t(`Só restam ${line.max}.`, `Only ${line.max} left.`)}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between pt-2">
          <Stepper value={qty} min={0} max={line.max} onChange={set} />
          <button type="button" onClick={() => set(0)} className="link min-h-11 text-sm">{t("Retirar", "Remove")}<span className="sr-only">: {line.name}</span></button>
        </div>
      </div>
    </li>
  );
}

export function BagDrawer() {
  const { t, lang, price, bag, setBag, bagOpen, setBagOpen, instagram } = useSite();
  const dialog = useDialog(bagOpen, () => setBagOpen(false));
  const [promo, setPromo] = useState("");
  const { quote, loading, failed } = useQuote(bag, lang, { promo, active: bagOpen });
  const close = () => setBagOpen(false);
  const pieces = bag.reduce((n, i) => n + i.qty, 0);
  // Um artigo que saiu da loja deixa de existir na resposta: retira-se do carrinho.
  const gone = quote && !loading ? bag.length - quote.lines.length : 0;

  return (
    <dialog {...dialog} aria-label={t("Carrinho", "Bag")} className="drawer tone tone-cream">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-6 pt-4 pb-2">
          <h2 className="wide wide-md">{t("Carrinho", "Bag")}{pieces > 0 && <span className="quiet num ml-3 text-base font-normal tracking-normal [font-stretch:106%]">{pieces} {pieces === 1 ? t("peça", "piece") : t("peças", "pieces")}</span>}</h2>
          <button type="button" onClick={close} className="link min-h-11">{t("Fechar", "Close")}</button>
        </div>
        {!bag.length ? (
          <div className="flex flex-1 flex-col items-start justify-center gap-6 px-6">
            <p className="lead">{t("Ainda não há nada aqui.", "Nothing in here yet.")}</p>
            <L href="/shop" onClick={close} className="btn">{t("Ir à loja", "Go to the shop")}</L>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto overscroll-contain px-6" aria-busy={loading}>
              {gone > 0 && quote && (
                <p role="alert" className="py-3 text-sm">
                  {t("Um artigo do teu carrinho já não está na loja.", "An item in your bag is no longer in the shop.")}{" "}
                  <button type="button" className="link" onClick={() => setBag(quote.lines.map(({ sku, size, qty }) => ({ sku, size, qty })))}>{t("Retirar", "Remove")}</button>
                </p>
              )}
              {failed && <p role="alert" className="py-3">{t("Não conseguimos ler os preços. Verifica a ligação.", "We couldn’t load prices. Check your connection.")}</p>}
              {!quote && !failed && <p className="quiet py-6">{t("A abrir o carrinho…", "Opening your bag…")}</p>}
              <ul>{quote?.lines.map((line) => <Line key={`${line.sku}:${line.size}`} line={line} />)}</ul>
              {quote && quote.suggestions.length > 0 && (
                <section className="py-6">
                  <h3 className="mb-3 font-semibold">{t("Fica bem com isto", "Goes well with this")}</h3>
                  <ul className="grid grid-cols-2 gap-4">
                    {quote.suggestions.map((s) => (
                      <li key={s.id}>
                        <L href={`/shop/${s.id}`} onClick={close} className="block">
                          <span className="relative block aspect-square bg-[#e4dccb]"><Img src={s.image} alt="" sizes="200px" className="object-contain p-2" /></span>
                          <span className="mt-2 block text-sm font-semibold">{s.name}</span>
                          {s.price !== null && <span className="num text-sm">{price(s.price)}</span>}
                        </L>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
            {quote && (
              <div className="line border-t px-6 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <PromoField value={promo} onApply={setPromo} error={promoText(quote.promoError, price(quote.promoMinimum), t)} />
                <dl className="space-y-1 text-sm">
                  <div className="flex justify-between"><dt>Subtotal</dt><dd className="num">{price(quote.subtotal)}</dd></div>
                  {quote.discount > 0 && <div className="flex justify-between"><dt>{t("Desconto", "Discount")} {quote.promo}</dt><dd className="num">−{price(quote.discount)}</dd></div>}
                  <div className="flex justify-between"><dt>{t("Portes", "Shipping")}</dt><dd className="quiet">{instagram ? t("combinados no Instagram", "arranged on Instagram") : t("calculados no checkout", "worked out at checkout")}</dd></div>
                  <div className="flex justify-between pt-1 text-base font-semibold"><dt>Total</dt><dd className="num">{price(quote.total)}</dd></div>
                </dl>
                {quote.ok && instagram ? (
                  <div className="mt-4"><InstagramBuy key={JSON.stringify(quote.lines)} ready={() => !loading} label={t("Comprar no Instagram", "Buy on Instagram")} lines={quote.lines} total={quote.total} promo={quote.promo} /></div>
                ) : quote.ok ? (
                  <L href={`/checkout${quote.promo ? `?promo=${encodeURIComponent(quote.promo)}` : ""}`} onClick={close} className="btn mt-4 w-full">Checkout</L>
                ) : (
                  <button type="button" disabled className="btn mt-4 w-full">Checkout</button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
