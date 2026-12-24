import type { Store } from "./content";
import { findSku, makeQuote, parseLines, type Quote } from "./quote";
import type { CartLine, Lang, Zone } from "./types";

export type OrderError =
  | "CHECKOUT_UNAVAILABLE"
  | "DELIVERY_UNAVAILABLE"
  | "DELIVERY_DESTINATION_MISMATCH"
  | "INSUFFICIENT_STOCK"
  | "INVALID_ORDER"
  | "PRICE_CHANGED"
  | "SKU_NOT_FOUND";

/** `item`, `itemName`, `size` e os restantes campos de topo mantêm o formato que a folha de encomendas já recebia. */
export interface OrderDetails {
  item: string;
  itemName: string;
  size: string;
  subtotal: number;
  shipping: number;
  total: number;
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  address: string;
  address2: string;
  city: string;
  province: string;
  postalCode: string;
  notes: string;
  country: string;
  discount: number;
  promo: string;
  lang: Lang;
  items: { sku: string; size: string; qty: number; id: string; name: string; color: string; image: string; price: number }[];
}

type Result = { ok: true; order: OrderDetails; quote: Quote } | { ok: false; error: OrderError };

/** Destino que é também uma cidade: o campo "Cidade" fica preenchido e bloqueado. */
export const CITY_DESTINATION = "Matola";

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Números móveis moçambicanos: 82 a 87, com ou sem +258. */
const PHONE_MZ = /^(?:\+?258)?(8[2-7]\d{7})$/;
const PHONE_INTL = /^\+[1-9]\d{6,14}$/;

export function cleanPhone(value: string, country: string): string | null {
  const digits = value.replace(/[\s().-]/g, "");
  if (country === "MZ") {
    const m = PHONE_MZ.exec(digits);
    return m ? `+258${m[1]}` : null;
  }
  return PHONE_INTL.test(digits) ? digits : null;
}

export const findZone = (zones: Zone[], country: string, region: string) => zones.find((z) => z.active && z.country === country && z.region === region);

/** Aceita a lista do saco ou um só artigo, como nos links antigos /checkout?item=…&size=… */
export function orderLines(input: Record<string, unknown>): CartLine[] {
  if (Array.isArray(input.items)) return parseLines(input.items);
  return parseLines([{ sku: input.item, size: input.size, qty: 1 }]);
}

/** Valida o pedido e calcula o preço no servidor; o navegador nunca decide quanto se paga. */
export function buildOrder(input: Record<string, unknown>, store: Store, promoUses: number): Result {
  const text = (key: string, max = 200): string => {
    const value = input[key];
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  };
  const fail = (error: OrderError): Result => ({ ok: false, error });
  const lang: Lang = input.lang === "en" ? "en" : "pt";

  const items = orderLines(input);
  if (!items.length || items.some((item) => !findSku(store.products, item.sku))) return fail("SKU_NOT_FOUND");
  for (const item of items) {
    const { product } = findSku(store.products, item.sku)!;
    if (product.sizes.length && !product.sizes.includes(item.size)) return fail("INVALID_ORDER");
  }

  const country = text("country", 2) || "MZ";
  const province = text("province");
  const zone = findZone(store.docs.zone, country, province);
  if (!zone) return fail("DELIVERY_UNAVAILABLE");

  const quote = makeQuote(store, items, lang, { code: text("promo", 40), uses: promoUses }, zone);
  if (!quote.ok) return fail("INSUFFICIENT_STOCK");

  const phone = cleanPhone(text("phone"), country);
  const email = text("email").toLowerCase();
  const required = { firstName: text("firstName"), lastName: text("lastName"), address: text("address"), city: text("city") };
  if (!phone || !EMAIL.test(email) || Object.values(required).some((value) => !value)) return fail("INVALID_ORDER");

  if (country === "MZ") {
    const inCityDestination = required.city.toLowerCase() === CITY_DESTINATION.toLowerCase();
    if (inCityDestination !== (province === CITY_DESTINATION)) return fail("DELIVERY_DESTINATION_MISMATCH");
  }

  if (input.expectedTotal !== quote.total) return fail("PRICE_CHANGED");

  const label = (l: Quote["lines"][number]) => `${l.name} (${l.color})${l.qty > 1 ? ` x${l.qty}` : ""}`;
  return {
    ok: true,
    quote,
    order: {
      item: quote.lines.map((l) => l.sku).join(", "),
      itemName: quote.lines.map(label).join(", "),
      size: quote.lines.map((l) => l.size).filter(Boolean).join(", "),
      subtotal: quote.subtotal,
      shipping: quote.shipping ?? 0,
      total: quote.total,
      email,
      phone,
      ...required,
      address2: text("address2"),
      province,
      postalCode: text("postalCode", 20),
      notes: text("notes", 1000),
      country,
      discount: quote.discount,
      promo: quote.promo,
      lang,
      items: quote.lines.map(({ sku, size, qty, id, name, color, image, price }) => ({ sku, size, qty, id, name, color, image, price })),
    },
  };
}
