"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { OrderError } from "@/lib/store/order";
import { countryName, money, pick } from "@/lib/store/i18n";
import type { Address, CartLine, Zone } from "@/lib/store/types";
import { PromoField, promoText } from "./bag";
import { Img, L, useMounted } from "./bits";
import { Field } from "./form";
import { InstagramBuy } from "./instagram";
import { cartId, track, useSite } from "./state";
import { useQuote } from "./use-quote";

type Failure = OrderError | "PAYMENT_FAILED" | "TOO_MANY";
/** Destino que é também uma cidade: o campo fica preenchido e bloqueado. */
const CITY = "Matola";

function failText(code: string, t: (pt: string, en: string) => string): string {
  const texts: Record<Failure, string> = {
    CHECKOUT_UNAVAILABLE: t("O pagamento está temporariamente indisponível.", "Payment is temporarily unavailable."),
    DELIVERY_UNAVAILABLE: t("Não há entrega para este destino.", "We don’t deliver to this destination."),
    DELIVERY_DESTINATION_MISMATCH: t("Confirma o destino de entrega para a tua cidade.", "Check that your city matches the delivery destination."),
    INSUFFICIENT_STOCK: t("Um dos artigos acabou de esgotar. Vê o resumo.", "One of the items has just sold out. Check the summary."),
    INVALID_ORDER: t("Verifica o telefone e os dados de entrega.", "Check the phone number and delivery details."),
    PRICE_CHANGED: t("O preço ou os portes mudaram. Confirma o novo total e tenta de novo.", "The price or shipping changed. Check the new total and try again."),
    SKU_NOT_FOUND: t("Um dos artigos já não está na loja.", "One of the items is no longer in the shop."),
    TOO_MANY: t("Demasiadas tentativas. Espera uns minutos.", "Too many attempts. Wait a few minutes."),
    PAYMENT_FAILED: t("Não foi possível abrir o PaySuite. Tenta de novo com os mesmos dados.", "Couldn’t open PaySuite. Try again with the same details."),
  };
  return texts[code as Failure] ?? texts.PAYMENT_FAILED;
}

interface CheckoutProps {
  direct: CartLine | null;
  restore: string;
  initialPromo: string;
  zones: Zone[];
  payments: boolean;
  reminders: boolean;
  email: string;
  addresses: Address[];
}

export function Checkout({ direct, restore, initialPromo, zones, payments, reminders, email: knownEmail, addresses }: CheckoutProps) {
  const { t, lang, price, currency, bag, setBag, instagram } = useSite();
  const mounted = useMounted();
  const countries = [...new Set(zones.map((z) => z.country))];
  const first = addresses[0];
  const [saved, setSaved] = useState(0);
  const chosen = addresses[saved];
  const [line, setLine] = useState(direct);
  const [promo, setPromo] = useState(initialPromo);
  const [country, setCountry] = useState(first && countries.includes(first.country) ? first.country : (countries[0] ?? "MZ"));
  const [region, setRegion] = useState(zones.some((z) => z.region === first?.province) ? (first?.province ?? "") : "");
  const [city, setCity] = useState(first?.city ?? "");
  const [email, setEmail] = useState(knownEmail);
  const [remind, setRemind] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const items = line ? [line] : bag;
  const { quote, loading, failed } = useQuote(items, lang, { promo, country, region });
  const zone = zones.find((z) => z.country === country && z.region === region);
  const locked = country === "MZ" && region === CITY;

  useEffect(() => {
    track("checkout");
  }, []);

  // Link do lembrete: volta a pôr no saco o que lá estava.
  useEffect(() => {
    if (!restore) return;
    fetch(`/api/cart?id=${encodeURIComponent(restore)}`)
      .then((r) => r.json() as Promise<{ items: CartLine[] }>)
      .then((r) => r.items.length && setBag(r.items))
      .catch(() => undefined);
  }, [restore, setBag]);

  function saveReminder(on: boolean, address: string) {
    void fetch("/api/cart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: cartId(), items, lang, email: address, consent: on }) }).catch(() => undefined);
  }

  function applyAddress(index: number) {
    const a = addresses[index];
    setSaved(index);
    if (!a) return;
    if (countries.includes(a.country)) setCountry(a.country);
    setRegion(zones.some((z) => z.country === a.country && z.region === a.province) ? a.province : "");
    setCity(a.city);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !quote?.ok || quote.shipping === null) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, items, lang, promo: quote.promo, cartId: line ? "" : cartId(), expectedTotal: quote.total }),
      });
      const json = (await res.json()) as { checkoutUrl?: string; error?: string };
      if (!res.ok || !json.checkoutUrl) throw new Error(json.error);
      sessionStorage.setItem("nr.paying", line ? "item" : "bag");
      window.location.assign(json.checkoutUrl);
    } catch (cause) {
      setError(failText(cause instanceof Error ? cause.message : "", t));
      setBusy(false);
    }
  }

  if (!mounted) return <p className="quiet min-h-[60dvh] py-16">{t("A abrir o checkout…", "Opening checkout…")}</p>;
  if (!items.length) {
    return <div className="flex min-h-[60dvh] flex-col items-start gap-6 py-16"><p className="lead">{t("O carrinho está vazio.", "Your bag is empty.")}</p><L href="/shop" className="btn">{t("Ir à loja", "Go to the shop")}</L></div>;
  }

  const summary = (
    <div aria-busy={loading}>
      {failed && <p role="alert">{t("Não conseguimos ler os preços. Verifica a ligação.", "We couldn’t load prices. Check your connection.")}</p>}
      {!quote && !failed && <p className="quiet">{t("A calcular…", "Working it out…")}</p>}
      {quote && (
        <>
          <ul className="line border-b">
            {quote.lines.map((l) => (
              <li key={`${l.sku}${l.size}`} className="flex gap-4 pb-4">
                <span className="relative block size-20 shrink-0 bg-[#e4dccb]"><Img src={l.image} alt="" sizes="80px" className="object-contain p-1" /></span>
                <span className="min-w-0 flex-1"><strong className="block leading-tight">{l.name}</strong><span className="quiet text-sm">{[l.color, l.size, l.qty > 1 && `× ${l.qty}`].filter(Boolean).join(", ")}</span>
                  {l.max < l.qty && <strong role="alert" className="block text-sm text-[#b3261e]">{l.max === 0 ? t("Não está disponível", "Not available") : t(`Só restam ${l.max}`, `Only ${l.max} left`)}</strong>}
                </span>
                <span className="num">{price(l.total)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4"><PromoField value={promo} onApply={setPromo} error={promoText(quote.promoError, price(quote.promoMinimum), t)} /></div>
          <dl className="mt-3 space-y-1.5">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="num">{price(quote.subtotal)}</dd></div>
            {quote.discount > 0 && <div className="flex justify-between"><dt>{t("Desconto", "Discount")} {quote.promo}</dt><dd className="num">−{price(quote.discount)}</dd></div>}
            <div className="flex justify-between"><dt>{t("Portes", "Shipping")}</dt><dd className={quote.shipping === null ? "quiet" : "num"}>{quote.shipping === null ? (instagram ? t("combinados no Instagram", "arranged on Instagram") : t("escolhe o destino", "choose a destination")) : quote.shipping === 0 ? t("grátis", "free") : price(quote.shipping)}</dd></div>
            <div className="line flex items-baseline justify-between border-t pt-3"><dt className="font-semibold">Total</dt><dd className="wide num text-2xl">{price(quote.total)}</dd></div>
            {currency !== "MZN" && <p className="quiet text-sm">{t(`A cobrança é feita em meticais: ${money(quote.total, lang)}. O valor em ${currency} é indicativo.`, `You’ll be charged in meticais: ${money(quote.total, lang)}. The ${currency} amount is indicative.`)}</p>}
          </dl>
          {line && bag.length > 0 && <button type="button" onClick={() => setLine(null)} className="link mt-3 min-h-11 text-sm">{t("Comprar antes o que está no carrinho", "Check out my bag instead")}</button>}
        </>
      )}
    </div>
  );

  // Sem pagamento no site não há formulário: o pedido segue direto para o Instagram.
  if (instagram) {
    return (
      <div className="max-w-xl">
        {summary}
        <div className="mt-6">
          {quote?.ok ? <InstagramBuy key={JSON.stringify(quote.lines)} ready={() => !loading} label={t("Comprar no Instagram", "Buy on Instagram")} lines={quote.lines} total={quote.total} promo={quote.promo} />
            : <button type="button" disabled className="btn w-full">{t("Comprar no Instagram", "Buy on Instagram")}</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-20">
      <aside aria-label={t("Resumo", "Summary")} className="h-fit lg:sticky lg:top-24 lg:order-2">
        <details className="line border-y lg:hidden">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between"><span className="link">{t("Ver resumo", "Show summary")}</span><strong className="num">{quote ? price(quote.total) : ""}</strong></summary>
          <div className="pt-2 pb-6">{summary}</div>
        </details>
        <div className="hidden lg:block">{summary}</div>
      </aside>

      <form onSubmit={submit} className="flex flex-col gap-12 lg:order-1">
        <section aria-labelledby="c1">
          <h2 id="c1" className="wide wide-md mb-4">{t("Contacto", "Contact")}</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => remind && saveReminder(true, email)} />
            <Field key={`phone${saved}`} label={t("Telefone", "Phone")} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder={country === "MZ" ? "+258 8X XXX XXXX" : "+"} defaultValue={chosen?.phone} required />
          </div>
          {reminders && !line && (
            <label className="quiet mt-4 flex items-start gap-2.5 text-sm"><input type="checkbox" checked={remind} onChange={(e) => { setRemind(e.target.checked); saveReminder(e.target.checked, email); }} className="mt-0.5 size-4 accent-current" />{t("Se eu não acabar, lembrem-me por email. Uma vez só.", "If I don’t finish, remind me by email. Once only.")}</label>
          )}
          {!knownEmail && <p className="quiet mt-3 text-sm">{t("Não precisas de conta.", "No account needed.")} <L href="/account/login" className="link">{t("Já tenho uma", "I already have one")}</L></p>}
        </section>

        <section aria-labelledby="c2">
          <h2 id="c2" className="wide wide-md mb-4">{t("Entrega", "Delivery")}</h2>
          {addresses.length > 0 && (
            <label className="mb-5 block"><span className="text-sm">{t("Morada guardada", "Saved address")}</span>
              <select value={saved} onChange={(e) => applyAddress(Number(e.target.value))} className="field">{addresses.map((a, i) => <option key={i} value={i}>{a.address}, {a.city}</option>)}<option value={-1}>{t("Outra morada", "Another address")}</option></select>
            </label>
          )}
          <div key={saved} className="grid gap-5 sm:grid-cols-2">
            <label className="block"><span className="text-sm">{t("País", "Country")}</span>
              <select name="country" value={country} onChange={(e) => { setCountry(e.target.value); setRegion(""); }} autoComplete="country" className="field">{countries.map((c) => <option key={c} value={c}>{countryName(c, lang)}</option>)}</select>
            </label>
            <label className="block"><span className="text-sm">{t("Destino de entrega", "Delivery destination")}</span>
              <select name="province" required value={region} onChange={(e) => setRegion(e.target.value)} autoComplete="address-level1" className="field"><option value="" disabled>{t("Escolher", "Choose")}</option>{zones.filter((z) => z.country === country).map((z) => <option key={z.id} value={z.region}>{`${z.region}, ${money(z.fee, lang)}`}</option>)}</select>
            </label>
            {zone && (pick(lang, zone.eta) || pick(lang, zone.taxNote)) && <p className="quiet text-sm sm:col-span-2">{[pick(lang, zone.eta), pick(lang, zone.taxNote)].filter(Boolean).join(". ")}</p>}
            <Field label={t("Nome", "First name")} name="firstName" autoComplete="given-name" defaultValue={chosen?.firstName} required />
            <Field label={t("Apelido", "Last name")} name="lastName" autoComplete="family-name" defaultValue={chosen?.lastName} required />
            <Field label={t("Morada", "Address")} name="address" autoComplete="address-line1" defaultValue={chosen?.address} required className="sm:col-span-2" />
            <Field label={t("Bairro, apartamento", "Area, apartment")} name="address2" autoComplete="address-line2" defaultValue={chosen?.address2} optional={t("opcional", "optional")} className="sm:col-span-2" />
            <Field label={t("Cidade", "City")} name="city" autoComplete="address-level2" value={locked ? CITY : city} readOnly={locked} onChange={(e) => setCity(e.target.value)} required />
            <Field label={t("Código postal", "Postal code")} name="postalCode" autoComplete="postal-code" defaultValue={chosen?.postalCode} optional={country === "MZ" ? t("opcional", "optional") : undefined} required={country !== "MZ"} />
            <label className="block sm:col-span-2"><span className="text-sm">{t("Notas para a entrega", "Delivery notes")} <span className="quiet">({t("opcional", "optional")})</span></span><textarea name="notes" rows={2} maxLength={1000} className="field" /></label>
          </div>
        </section>

        <section aria-labelledby="c3">
          <h2 id="c3" className="wide wide-md mb-3">{t("Pagamento", "Payment")}</h2>
          <p className="lead">{payments ? t("Pagas na página segura do PaySuite, com cartão ou carteira móvel.", "You’ll pay on PaySuite’s secure page, by card or mobile wallet.") : t("O pagamento está temporariamente indisponível. O carrinho fica guardado.", "Payment is temporarily unavailable. Your bag is saved.")}</p>
          <button type="submit" disabled={busy || !payments || !quote?.ok || loading} data-busy={busy} className="btn mt-6 w-full">
            {busy ? t("A abrir o PaySuite", "Opening PaySuite") : quote?.shipping != null ? `${t("Pagar", "Pay")} ${money(quote.total, lang)}` : t("Pagar", "Pay")}
          </button>
          <p role="alert" className="mt-3 min-h-6 font-semibold">{error}</p>
        </section>
      </form>
    </div>
  );
}
