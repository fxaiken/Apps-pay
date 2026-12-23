import { sections, type Product } from "./config";

/** Destino que é também uma cidade: o campo "Cidade" fica preenchido e bloqueado. */
export const CITY_DESTINATION = "Matola";

export function findProduct(id: string): Product | undefined {
  return sections.flatMap((section) => section.products).find((product) => product.id === id);
}

export function formatPrice(value: number): string {
  return `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} MZN`;
}

export function checkoutHref(id: string, size?: string): string {
  return `/checkout?item=${encodeURIComponent(id)}${size ? `&size=${encodeURIComponent(size)}` : ""}`;
}
