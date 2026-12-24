import "server-only";
import { allDocs } from "./content";
import { one, rows } from "./db";
import type { OrderDetails } from "./order";

export interface Metrics {
  sales: number; revenue: number; visitors: number; bags: number; checkouts: number; abandoned: number; abandonedValue: number; open: number; unpaid: number; mismatch: number; returns: number; reviews: number; messages: number;
  days: { day: string; revenue: number; sales: number }[];
  products: { name: string; qty: number; revenue: number }[];
  collections: { name: string; qty: number; revenue: number; views: number }[];
  origins: { name: string; visitors: number }[];
}

const DAY = 86_400_000;
/** O dia comercial é o de Maputo (UTC+2). */
const localDay = (time: number) => new Date(time + 7_200_000).toISOString().slice(0, 10);

/** Só dados registados por esta loja; sem registos, tudo fica a zero. */
export async function metrics(span: number): Promise<Metrics> {
  const now = Date.now();
  const first = localDay(now - (span - 1) * DAY);
  const since = new Date(Date.parse(`${first}T00:00:00+02:00`)).toISOString();
  const count = async (sql: string, args: string[] = []) => Number((await one(sql, args))?.n ?? 0);
  const [paid, docs, visits, bags, checkouts, carts, open, unpaid, mismatch, returns, reviews, messages, views] = await Promise.all([
    rows("SELECT total,data,created_at FROM orders WHERE payment='paid' AND created_at>=?", [since]), allDocs(),
    rows("SELECT visitor, day, MIN(at) at, ref FROM events WHERE at>=? GROUP BY day,visitor", [since]),
    count("SELECT COUNT(DISTINCT day||visitor) n FROM events WHERE type='bag' AND at>=?", [since]), count("SELECT COUNT(DISTINCT day||visitor) n FROM events WHERE type='checkout' AND at>=?", [since]),
    one("SELECT COUNT(*) n, COALESCE(SUM(total),0) value FROM carts WHERE total>0 AND updated_at>=? AND updated_at<? AND (order_id IS NULL OR order_id NOT IN (SELECT id FROM orders WHERE payment IN ('paid','refunded')))", [since, new Date(now - 3 * 3_600_000).toISOString()]),
    count("SELECT COUNT(*) n FROM orders WHERE payment='paid' AND status IN ('new','preparing')"), count("SELECT COUNT(*) n FROM orders WHERE payment='pending'"), count("SELECT COUNT(*) n FROM orders WHERE payment='mismatch'"),
    count("SELECT COUNT(*) n FROM returns WHERE status='requested'"), count("SELECT COUNT(*) n FROM reviews WHERE status='pending'"), count("SELECT COUNT(*) n FROM messages WHERE status='open'"),
    rows("SELECT path, COUNT(DISTINCT day||visitor) n FROM events WHERE type='view' AND at>=? AND path LIKE '%/collections/%' GROUP BY path", [since]),
  ]);

  const days = new Map(Array.from({ length: span }, (_, i) => [localDay(now - (span - 1 - i) * DAY), { revenue: 0, sales: 0 }]));
  const products = new Map<string, { name: string; qty: number; revenue: number }>();
  const collections = new Map(docs.collection.map((c) => [c.id, { name: c.name, qty: 0, revenue: 0, views: 0 }]));
  let revenue = 0;
  for (const row of paid) {
    revenue += Number(row.total);
    const bucket = days.get(localDay(Date.parse(String(row.created_at))));
    if (bucket) { bucket.revenue += Number(row.total); bucket.sales++; }
    for (const item of (JSON.parse(String(row.data)) as OrderDetails).items) {
      const value = item.price * item.qty;
      const p = products.get(item.id) ?? { name: item.name, qty: 0, revenue: 0 };
      products.set(item.id, { ...p, qty: p.qty + item.qty, revenue: p.revenue + value });
      const c = collections.get(docs.product.find((x) => x.id === item.id)?.collection ?? "");
      if (c) { c.qty += item.qty; c.revenue += value; }
    }
  }
  for (const v of views) {
    const c = collections.get(/\/collections\/([^/?]+)/.exec(String(v.path))?.[1] ?? "");
    if (c) c.views += Number(v.n);
  }
  const origins = new Map<string, number>();
  for (const v of visits) origins.set(String(v.ref) || "Direto ou desconhecido", (origins.get(String(v.ref) || "Direto ou desconhecido") ?? 0) + 1);
  return {
    sales: paid.length, revenue, visitors: visits.length, bags, checkouts, abandoned: Number(carts?.n ?? 0), abandonedValue: Number(carts?.value ?? 0), open, unpaid, mismatch, returns, reviews, messages,
    days: [...days].map(([day, d]) => ({ day, ...d })),
    products: [...products.values()].sort((a, b) => b.qty - a.qty).slice(0, 8),
    collections: [...collections.values()].filter((c) => c.qty || c.views).sort((a, b) => b.revenue - a.revenue || b.views - a.views),
    origins: [...origins].map(([name, visitors]) => ({ name, visitors })).sort((a, b) => b.visitors - a.visitors).slice(0, 8),
  };
}
