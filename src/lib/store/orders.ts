import "server-only";
import type { Row } from "@libsql/client";
import { siteUrl, stockKey } from "./content";
import { getDb, one, rows, run } from "./db";
import { href, money, tx } from "./i18n";
import { IG } from "./instagram";
import { mailReady, sendMail } from "./mail";
import type { OrderDetails } from "./order";
import type { CartLine } from "./types";

export type Payment = "pending" | "paid" | "failed" | "refunded" | "mismatch";
export type OrderStatus = "new" | "preparing" | "shipped" | "delivered" | "cancelled";

export interface Order {
  id: string;
  /** Pagamento combinado no Instagram, confirmado à mão pela equipa. */
  manual: boolean;
  userId: string | null;
  payment: Payment;
  status: OrderStatus;
  tracking: string;
  total: number;
  createdAt: string;
  data: OrderDetails;
}

/** Tempo que uma encomenda por pagar segura o stock: duas horas no PaySuite, um dia no Instagram. */
const HOLD = 2 * 3_600_000;
const HOLD_MANUAL = 24 * 3_600_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const HELD = `created_at>(CASE WHEN payment_id LIKE '${IG}%' THEN ? ELSE ? END)`;

const toOrder = (row: Row): Order => ({
  id: String(row.id), manual: String(row.payment_id ?? "").startsWith(IG), userId: row.user_id ? String(row.user_id) : null, payment: row.payment as Payment, status: row.status as OrderStatus,
  tracking: String(row.tracking ?? ""), total: Number(row.total), createdAt: String(row.created_at), data: JSON.parse(String(row.data)) as OrderDetails,
});

export async function getOrder(id: string): Promise<Order | undefined> {
  const row = await one("SELECT * FROM orders WHERE id=?", [id]);
  return row && toOrder(row);
}

/** null se a base de dados não estiver ligada ou não conhecer o pagamento. */
export async function orderByPayment(paymentId: string): Promise<Order | null> {
  if (!(await getDb())) return null;
  const row = await one("SELECT * FROM orders WHERE payment_id=?", [paymentId]);
  return row ? toOrder(row) : null;
}

export const userOrders = async (userId: string) => (await rows("SELECT * FROM orders WHERE user_id=? AND payment!='failed' ORDER BY created_at DESC", [userId])).map(toOrder);

export async function listOrders(filter: string, limit = 200): Promise<Order[]> {
  const where: Record<string, string> = {
    open: "payment='paid' AND status IN ('new','preparing')", shipped: "status='shipped'", pending: "payment IN ('pending','mismatch')", done: "status IN ('delivered','cancelled')",
  };
  return (await rows(`SELECT * FROM orders ${where[filter] ? `WHERE ${where[filter]}` : ""} ORDER BY created_at DESC LIMIT ?`, [limit])).map(toOrder);
}

/** Só altera artigos cujo stock é contado. */
const restock = async (items: CartLine[]) => {
  for (const i of items) await run("UPDATE stock SET qty=qty+? WHERE key=?", [i.qty, stockKey(i.sku, i.size)]);
};

/** Reserva o stock sem nunca vender a mais: cada linha é uma atualização condicional. */
export async function reserve(items: CartLine[]): Promise<boolean> {
  if (!(await getDb())) return true;
  await releaseStale();
  const done: CartLine[] = [];
  for (const item of items) {
    const key = stockKey(item.sku, item.size);
    const changed = await run("UPDATE stock SET qty=qty-? WHERE key=? AND qty>=?", [item.qty, key, item.qty]);
    if (changed) done.push(item);
    else if (await one("SELECT 1 FROM stock WHERE key=?", [key])) {
      await restock(done);
      return false;
    }
  }
  return true;
}

export async function unreserve(items: CartLine[]): Promise<void> {
  if (await getDb()) await restock(items);
}

/** Devolve o stock de encomendas que ficaram por pagar. */
export async function releaseStale(): Promise<number> {
  const stale = await rows(`UPDATE orders SET reserved=0 WHERE reserved=1 AND payment='pending' AND NOT ${HELD} RETURNING data`, [ago(HOLD_MANUAL), ago(HOLD)]);
  for (const row of stale) await restock((JSON.parse(String(row.data)) as OrderDetails).items);
  return stale.length;
}

export async function createOrder(id: string, paymentId: string, userId: string | null, order: OrderDetails, cartId: string): Promise<void> {
  if (!(await getDb())) return;
  const now = new Date().toISOString();
  await run("INSERT INTO orders VALUES(?,?,?,?,'pending','new','',?,?,1,?,?,?)", [id, userId, order.email, paymentId, order.total, order.promo, JSON.stringify(order), now, now]);
  if (cartId) await run("UPDATE carts SET order_id=? WHERE id=?", [id, cartId]);
}

export async function promoUses(code: string): Promise<number> {
  if (!code || !(await getDb())) return 0;
  const row = await one(`SELECT COUNT(*) n FROM orders WHERE UPPER(promo)=? AND (payment='paid' OR (payment='pending' AND ${HELD}))`, [code.trim().toUpperCase(), ago(HOLD_MANUAL), ago(HOLD)]);
  return Number(row?.n ?? 0);
}

/** Pode ser chamado várias vezes para o mesmo pagamento: só a primeira tem efeito. */
export async function settlePayment(id: string, result: "paid" | "failed", amount?: number): Promise<void> {
  if (!(await getDb())) return;
  const order = await getOrder(id);
  if (!order) return;
  const now = new Date().toISOString();
  if (result === "failed") {
    const row = await one("UPDATE orders SET payment='failed', updated_at=? WHERE id=? AND payment='pending' RETURNING reserved", [now, id]);
    if (row?.reserved) {
      const freed = await run("UPDATE orders SET reserved=0 WHERE id=? AND reserved=1", [id]);
      if (freed) await restock(order.data.items);
    }
    return;
  }
  // Um valor diferente do pedido nunca é dado como pago: fica para a equipa verificar.
  if (amount !== undefined && Number.isFinite(amount) && amount < order.total) {
    await run("UPDATE orders SET payment='mismatch', updated_at=? WHERE id=? AND payment='pending'", [now, id]);
    return;
  }
  const row = await one("UPDATE orders SET payment='paid', updated_at=? WHERE id=? AND payment IN ('pending','failed') RETURNING reserved", [now, id]);
  if (!row) return;
  if (!row.reserved) for (const i of order.data.items) await run("UPDATE stock SET qty=MAX(0,qty-?) WHERE key=?", [i.qty, stockKey(i.sku, i.size)]);
  await run("UPDATE orders SET reserved=0 WHERE id=?", [id]);
  await mailOrder(order, "paid");
}

const COPY = {
  received: { pt: ["Encomenda registada", "Registámos a tua encomenda. Falta combinar o pagamento connosco pelo Instagram. As peças ficam guardadas durante 24 horas."], en: ["Order registered", "We’ve registered your order. The payment still has to be arranged with us on Instagram. Your pieces are on hold for 24 hours."] },
  paid: { pt: ["Encomenda confirmada", "Recebemos o pagamento. Avisamos-te quando a encomenda sair."], en: ["Order confirmed", "We’ve received your payment. We’ll let you know when your order is on its way."] },
  shipped: { pt: ["A tua encomenda saiu", "A encomenda está a caminho."], en: ["Your order is on its way", "Your order has shipped."] },
  delivered: { pt: ["Encomenda entregue", "A encomenda foi dada como entregue. Se algo não estiver bem, responde-nos pelo apoio."], en: ["Order delivered", "Your order was marked as delivered. If anything isn’t right, get in touch through support."] },
} as const;

export async function mailOrder(order: Order, kind: keyof typeof COPY): Promise<void> {
  if (!mailReady()) return;
  const { lang } = order.data;
  const t = tx(lang);
  const [subject, line] = COPY[kind][lang];
  const items = order.data.items.map((i) => `${i.qty} × ${i.name}, ${i.color}${i.size ? `, ${i.size}` : ""}`).join("\n");
  const tracking = kind === "shipped" && order.tracking ? `\n\n${t("Seguimento", "Tracking")}: ${order.tracking}` : "";
  await sendMail([{
    to: order.data.email, lang, subject: `${subject} · ${order.id}`, text: `${line}\n\n${items}\n\nTotal: ${money(order.total, lang)}${tracking}`,
    action: { label: t("Ver encomenda", "View order"), url: `${siteUrl()}${href(lang, "/support")}?ref=${order.id}#track` },
  }]);
}

export const STATUS: Record<OrderStatus, { pt: string; en: string }> = {
  new: { pt: "Recebida", en: "Received" }, preparing: { pt: "Em preparação", en: "Being prepared" }, shipped: { pt: "A caminho", en: "On its way" },
  delivered: { pt: "Entregue", en: "Delivered" }, cancelled: { pt: "Cancelada", en: "Cancelled" },
};
export const PAYMENT: Record<Payment, { pt: string; en: string }> = {
  pending: { pt: "Por pagar", en: "Unpaid" }, paid: { pt: "Paga", en: "Paid" }, failed: { pt: "Pagamento falhou", en: "Payment failed" },
  refunded: { pt: "Reembolsada", en: "Refunded" }, mismatch: { pt: "Valor a verificar", en: "Under review" },
};
