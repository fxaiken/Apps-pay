"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CITY_DESTINATION, formatPrice } from "@/lib/store/catalog";
import type { OrderError } from "@/lib/store/order";

const CONTROL =
  "block min-h-12 w-full rounded-[8px] border border-white/30 bg-black px-3.5 py-3 text-base text-white placeholder:text-neutral-500 focus:border-white focus:outline-none focus:ring-2 focus:ring-white/40";

const ERRORS: Record<OrderError, string> = {
  CHECKOUT_UNAVAILABLE: "O pagamento está temporariamente indisponível. · Payment is temporarily unavailable.",
  DELIVERY_UNAVAILABLE: "Não há entrega para este destino. · Delivery is unavailable for this destination.",
  DELIVERY_DESTINATION_MISMATCH: "Confirme o destino de entrega para a sua cidade. · Check that your city matches the delivery destination.",
  INSUFFICIENT_STOCK: "Este artigo está esgotado. · This item is out of stock.",
  INVALID_ORDER: "Verifique os seus dados de contacto e entrega. · Check your contact and delivery details.",
  PRICE_CHANGED: "O preço ou a entrega mudou. Atualize a página. · The price or delivery changed. Reload the page.",
  SKU_NOT_FOUND: "Este artigo já não está disponível. · This item is no longer available.",
};
const FALLBACK_ERROR =
  "Não foi possível abrir o PaySuite. Tente novamente com os mesmos dados. · Couldn’t open PaySuite. Try again with the same details.";

interface FieldProps {
  label: string;
  optional?: boolean;
  wide?: boolean;
  children: (id: string) => ReactNode;
}

function Field({ label, optional, wide, children }: FieldProps) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", wide && "sm:col-span-2")}>
      <label htmlFor={id} className="text-sm text-neutral-200">
        {label}
        {optional && <span className="text-neutral-500"> (opcional · optional)</span>}
      </label>
      {children(id)}
    </div>
  );
}

interface CheckoutFormProps {
  itemId: string;
  price: number;
  sizes?: string[];
  selectedSize?: string;
  soldOut: boolean;
  destinations: { province: string; fee: number }[];
  paymentsAvailable: boolean;
  displayClass: string;
  labelClass: string;
}

export function CheckoutForm(props: CheckoutFormProps) {
  const { itemId, price, sizes, selectedSize, soldOut, destinations, paymentsAvailable, displayClass, labelClass } = props;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");
  const errorId = useId();

  const fee = destinations.find((d) => d.province === province)?.fee;
  const total = fee === undefined ? undefined : price + fee;
  const cityLocked = province === CITY_DESTINATION;
  const heading = cn(displayClass, "mb-4 text-2xl uppercase leading-none");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || total === undefined) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setPending(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ size: selectedSize, ...fields, item: itemId, expectedTotal: total }),
      });
      const json = (await res.json()) as { checkoutUrl?: string; error?: string };
      if (!res.ok || !json.checkoutUrl) throw new Error(json.error);
      window.location.assign(json.checkoutUrl);
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : "";
      setError(code in ERRORS ? ERRORS[code as OrderError] : FALLBACK_ERROR);
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-10 lg:order-1" aria-describedby={error ? errorId : undefined}>
      <section>
        <h2 className={heading}>Contacto · Contact</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" wide>
            {(id) => <input id={id} name="email" type="email" autoComplete="email" required className={CONTROL} />}
          </Field>
          <Field label="Telefone · Phone" wide>
            {(id) => <input id={id} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+258 8X XXX XXXX" required className={CONTROL} />}
          </Field>
        </div>
      </section>

      <section>
        <h2 className={heading}>Entrega · Delivery</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="País · Country" wide>
            {(id) => (
              <select id={id} name="country" autoComplete="country-name" className={CONTROL}>
                <option>Moçambique</option>
              </select>
            )}
          </Field>
          <Field label="Nome · First name">
            {(id) => <input id={id} name="firstName" autoComplete="given-name" required className={CONTROL} />}
          </Field>
          <Field label="Apelido · Last name">
            {(id) => <input id={id} name="lastName" autoComplete="family-name" required className={CONTROL} />}
          </Field>
          <Field label="Endereço · Address" wide>
            {(id) => <input id={id} name="address" autoComplete="address-line1" required className={CONTROL} />}
          </Field>
          <Field label="Bairro, apartamento · Area, apartment" optional wide>
            {(id) => <input id={id} name="address2" autoComplete="address-line2" className={CONTROL} />}
          </Field>
          <Field label="Cidade · City">
            {(id) => (
              <input
                id={id}
                name="city"
                autoComplete="address-level2"
                value={cityLocked ? CITY_DESTINATION : city}
                onChange={(event) => setCity(event.target.value)}
                readOnly={cityLocked}
                required
                className={CONTROL}
              />
            )}
          </Field>
          <Field label="Destino de entrega · Delivery destination">
            {(id) => (
              <select
                id={id}
                name="province"
                autoComplete="address-level1"
                required
                value={province}
                onChange={(event) => setProvince(event.target.value)}
                className={CONTROL}
              >
                <option value="" disabled>
                  Escolher · Choose
                </option>
                {destinations.map((d) => (
                  <option key={d.province} value={d.province}>
                    {`${d.province} · ${formatPrice(d.fee)}`}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Código postal · Postal code" optional>
            {(id) => <input id={id} name="postalCode" autoComplete="postal-code" className={CONTROL} />}
          </Field>
          {sizes && !selectedSize && (
            <Field label="Tamanho · Size">
              {(id) => (
                <select id={id} name="size" required defaultValue="" className={CONTROL}>
                  <option value="" disabled>
                    Escolher · Choose
                  </option>
                  {sizes.map((size) => (
                    <option key={size}>{size}</option>
                  ))}
                </select>
              )}
            </Field>
          )}
          <Field label="Notas para a entrega · Delivery notes" optional wide>
            {(id) => <textarea id={id} name="notes" rows={3} className={cn(CONTROL, "resize-y")} />}
          </Field>
        </div>
      </section>

      <section>
        <h2 className={heading}>Pagamento · Payment</h2>
        <div className="rounded-[12px] border-2 border-dashed border-white/50 px-5 py-8 text-center text-sm leading-relaxed text-neutral-300">
          <span lang="pt">{paymentsAvailable ? "Vai pagar no PaySuite." : "O pagamento está temporariamente indisponível."}</span>
          <br />
          <span lang="en">{paymentsAvailable ? "You’ll pay on PaySuite." : "Payment is temporarily unavailable."}</span>
        </div>
      </section>

      <div className="flex flex-col gap-4">
        {total !== undefined && (
          <p className="flex justify-between gap-4 text-sm text-neutral-200">
            <span>Total com envio · Total with shipping</span>
            <strong className="font-medium">{formatPrice(total)}</strong>
          </p>
        )}
        <button
          type="submit"
          disabled={pending || !paymentsAvailable || soldOut}
          className={cn(
            labelClass,
            "inline-flex min-h-14 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] bg-white px-4 text-[15px] uppercase text-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white enabled:hover:bg-black enabled:hover:text-white enabled:hover:ring-2 enabled:hover:ring-white disabled:opacity-50 sm:gap-2 sm:px-6 sm:text-lg",
          )}
        >
          <span lang="pt">{soldOut ? "Esgotado" : pending ? "A abrir PaySuite" : "Finalizar compra"}</span>
          <span aria-hidden="true">·</span>
          <span lang="en">{soldOut ? "Out of stock" : pending ? "Opening PaySuite" : "Complete order"}</span>
        </button>
        <output id={errorId} aria-live="polite" className={cn("block text-center text-sm", error ? "text-neutral-100" : "sr-only")}>
          {error}
        </output>
      </div>
    </form>
  );
}
