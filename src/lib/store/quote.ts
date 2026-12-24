import type { ProductView, Store } from "./content";
import { stockKey } from "./content";
import type { CartLine, Lang, Promo, Zone } from "./types";
import { pick } from "./i18n";

export const MAX_QTY = 10;

export interface QuoteLine extends CartLine {
  id: string;
  name: string;
  color: string;
  image: string;
  price: number;
  total: number;
  /** Quantidade máxima que se pode pedir. 0 = já não está disponível. */
  max: number;
}

export type PromoError = "UNKNOWN" | "EXPIRED" | "MINIMUM" | "USED";

export interface Quote {
  lines: QuoteLine[];
  subtotal: number;
  discount: number;
  shipping: number | null;
  total: number;
  promo: string;
  promoError: PromoError | "";
  promoMinimum: number;
  /** Só com linhas todas disponíveis se pode pagar. */
  ok: boolean;
}

export function findSku(products: ProductView[], sku: string) {
  for (const product of products) {
    const variant = product.variants.find((v) => v.sku === sku);
    if (variant) return { product, variant };
  }
  return undefined;
}

export function parseLines(input: unknown): CartLine[] {
  if (!Array.isArray(input)) return [];
  const merged = new Map<string, CartLine>();
  for (const raw of input.slice(0, 30) as unknown[]) {
    if (!raw || typeof raw !== "object") continue;
    const { sku, size, qty } = raw as Record<string, unknown>;
    if (typeof sku !== "string") continue;
    const line = { sku: sku.slice(0, 80), size: typeof size === "string" ? size.slice(0, 20) : "", qty: Math.min(MAX_QTY, Math.max(1, Math.floor(Number(qty)) || 1)) };
    const key = stockKey(line.sku, line.size);
    const same = merged.get(key);
    merged.set(key, same ? { ...same, qty: Math.min(MAX_QTY, same.qty + line.qty) } : line);
  }
  return [...merged.values()];
}

export function promoProblem(promo: Promo | undefined, subtotal: number, uses: number, now = Date.now()): PromoError | "" {
  if (!promo?.active) return "UNKNOWN";
  if ((promo.startsAt && Date.parse(promo.startsAt) > now) || (promo.endsAt && Date.parse(promo.endsAt) <= now)) return "EXPIRED";
  if (promo.maxUses !== null && uses >= promo.maxUses) return "USED";
  if (subtotal < promo.minimum) return "MINIMUM";
  return "";
}

/** Preços, disponibilidade, desconto e portes: calculados sempre no servidor. */
export function makeQuote(store: Store, items: CartLine[], lang: Lang, promo?: { code: string; uses: number }, zone?: Zone): Quote {
  const lines = items.flatMap((item): QuoteLine[] => {
    const found = findSku(store.products, item.sku);
    if (!found || found.product.price === null) return [];
    const { product, variant } = found;
    const sizeOk = product.sizes.length ? product.sizes.includes(item.size) : item.size === "";
    const left = product.stock[stockKey(item.sku, item.size)] ?? MAX_QTY;
    const max = product.buyable && !variant.soldOut && sizeOk ? Math.min(MAX_QTY, left) : 0;
    return [{
      ...item, id: product.id, name: product.name, color: pick(lang, variant.name), image: variant.images[0]?.src ?? "", price: found.product.price, total: found.product.price * item.qty, max,
    }];
  });
  const good = lines.filter((l) => l.max >= l.qty);
  const subtotal = good.reduce((sum, l) => sum + l.total, 0);
  const code = promo?.code.trim().toUpperCase() ?? "";
  const rule = code ? store.docs.promo.find((p) => p.id.toUpperCase() === code) : undefined;
  const promoError = code ? promoProblem(rule, subtotal, promo?.uses ?? 0) : "";
  const applied = rule && !promoError ? rule : undefined;
  const discount = !applied || applied.type === "shipping" ? 0 : Math.min(subtotal, applied.type === "percent" ? Math.round((subtotal * applied.value) / 100) : applied.value);
  const shipping = zone ? (applied?.type === "shipping" ? 0 : zone.fee) : null;
  return {
    lines, subtotal, discount, shipping, total: subtotal - discount + (shipping ?? 0),
    promo: applied?.id ?? "", promoError, promoMinimum: rule?.minimum ?? 0,
    ok: lines.length > 0 && good.length === lines.length && lines.length === items.length,
  };
}
