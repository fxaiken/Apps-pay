import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Documentação: https://paysuite.tech/docs/
const API = process.env.PAYSUITE_API_URL || "https://paysuite.tech/api/v1";

export function paymentsAvailable(): boolean {
  return Boolean(process.env.PAYSUITE_TOKEN && process.env.PAYSUITE_WEBHOOK_SECRET);
}

async function call(path: string, body?: object): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${process.env.PAYSUITE_TOKEN}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body && JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => null)) as { status?: string; message?: string; data?: Record<string, unknown> } | null;
  if (!res.ok || json?.status !== "success" || !json.data) {
    throw new Error(`PaySuite ${res.status}: ${json?.message ?? "resposta inesperada"}`);
  }
  return json.data;
}

export async function createPayment(payment: {
  amount: number;
  reference: string;
  description: string;
  return_url: string;
  webhook_url: string;
}): Promise<{ id: string; checkoutUrl: string }> {
  const data = await call("/payments", payment);
  if (typeof data.id !== "string" || typeof data.checkout_url !== "string") {
    throw new Error("PaySuite: resposta sem checkout_url");
  }
  return { id: data.id, checkoutUrl: data.checkout_url };
}

export async function getPayment(id: string): Promise<{ reference: string; status: string }> {
  const data = await call(`/payments/${encodeURIComponent(id)}`);
  return { reference: String(data.reference), status: String(data.status) };
}

/** X-Signature = HMAC-SHA256 (hex) do corpo exato do pedido. */
export function validSignature(rawBody: string, signature: string): boolean {
  const secret = process.env.PAYSUITE_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
