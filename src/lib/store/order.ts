import { CITY_DESTINATION, findProduct } from "./catalog";
import { destinations } from "./config";

export type OrderError =
  | "CHECKOUT_UNAVAILABLE"
  | "DELIVERY_UNAVAILABLE"
  | "DELIVERY_DESTINATION_MISMATCH"
  | "INSUFFICIENT_STOCK"
  | "INVALID_ORDER"
  | "PRICE_CHANGED"
  | "SKU_NOT_FOUND";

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
}

type Result = { ok: true; order: OrderDetails } | { ok: false; error: OrderError };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Números móveis moçambicanos: 82 a 87, com ou sem +258. */
const PHONE = /^(?:\+?258)?(8[2-7]\d{7})$/;

/** Valida o pedido e calcula o preço no servidor; o navegador nunca decide quanto se paga. */
export function buildOrder(input: Record<string, unknown>): Result {
  const text = (key: string, max = 200): string => {
    const value = input[key];
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  };
  const fail = (error: OrderError): Result => ({ ok: false, error });

  const product = findProduct(text("item"));
  if (!product) return fail("SKU_NOT_FOUND");
  if (product.soldOut) return fail("INSUFFICIENT_STOCK");
  const size = product.sizes ? text("size") : "";
  if (product.sizes && !product.sizes.includes(size)) return fail("INVALID_ORDER");

  const province = text("province");
  const destination = destinations.find((d) => d.province === province);
  if (!destination) return fail("DELIVERY_UNAVAILABLE");

  const phone = PHONE.exec(text("phone").replace(/[\s().-]/g, ""));
  const email = text("email");
  const required = { firstName: text("firstName"), lastName: text("lastName"), address: text("address"), city: text("city") };
  if (!phone || !EMAIL.test(email) || Object.values(required).some((value) => !value)) return fail("INVALID_ORDER");

  const inCityDestination = required.city.toLowerCase() === CITY_DESTINATION.toLowerCase();
  if (inCityDestination !== (province === CITY_DESTINATION)) return fail("DELIVERY_DESTINATION_MISMATCH");

  const total = product.price + destination.fee;
  if (input.expectedTotal !== total) return fail("PRICE_CHANGED");

  return {
    ok: true,
    order: {
      item: product.id,
      itemName: `${product.name} (${product.description})`,
      size,
      subtotal: product.price,
      shipping: destination.fee,
      total,
      email,
      phone: `+258${phone[1]}`,
      ...required,
      address2: text("address2"),
      province,
      postalCode: text("postalCode", 20),
      notes: text("notes", 1000),
    },
  };
}
