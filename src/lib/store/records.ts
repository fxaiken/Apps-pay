import "server-only";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { getDb } from "./db";
import type { OrderDetails } from "./order";

export type OrderRecord =
  | ({ event: "order.created"; reference: string; paymentId: string; createdAt: string } & OrderDetails)
  | { event: "payment.success" | "payment.failed"; reference: string; paymentId: string; amount: number; receivedAt: string };

/**
 * Guarda a encomenda. Com ORDERS_WEBHOOK_URL envia-a para lá (ex.: Google Sheets);
 * sem ele escreve em data/orders.jsonl ou, na Vercel, fica só na base de dados. Lança erro se não ficou guardada, para que
 * ninguém seja enviado para o pagamento de uma encomenda que se perdeu.
 */
export async function saveRecord(record: OrderRecord): Promise<void> {
  const url = process.env.ORDERS_WEBHOOK_URL;
  if (url) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(20_000),
    });
    // O Google Apps Script responde 200 mesmo quando falha, daí exigir { "ok": true }.
    const json = (await res.json().catch(() => null)) as { ok?: boolean } | null;
    if (!res.ok || json?.ok !== true) throw new Error(`ORDERS_WEBHOOK_URL não confirmou a encomenda (${res.status})`);
    return;
  }
  // Em alojamentos sem disco permanente o ficheiro desapareceria.
  if (process.env.VERCEL) {
    if (await getDb()) return;
    throw new Error("Defina DATABASE_URL ou ORDERS_WEBHOOK_URL: na Vercel não há disco permanente.");
  }
  const dir = path.join(/* turbopackIgnore: true */ process.cwd(), "data");
  await mkdir(dir, { recursive: true });
  await appendFile(path.join(dir, "orders.jsonl"), `${JSON.stringify(record)}\n`, { mode: 0o600 });
}
