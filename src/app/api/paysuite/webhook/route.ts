import { settlePayment } from "@/lib/store/orders";
import { validSignature } from "@/lib/store/paysuite";
import { saveRecord } from "@/lib/store/records";

interface PaySuiteEvent {
  event?: string;
  data?: { id?: string; amount?: number; reference?: string };
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (!validSignature(raw, request.headers.get("x-signature") ?? "")) {
    return Response.json({ error: "INVALID_SIGNATURE" }, { status: 401 });
  }

  let payload: PaySuiteEvent;
  try {
    payload = JSON.parse(raw) as PaySuiteEvent;
  } catch {
    return Response.json({ error: "INVALID_JSON" }, { status: 400 });
  }
  const { event, data } = payload;
  // Reembolsos e levantamentos não alteram encomendas.
  if (event !== "payment.success" && event !== "payment.failed") return Response.json({ ok: true });
  if (!data?.id || !data.reference) return Response.json({ error: "INVALID_EVENT" }, { status: 422 });

  try {
    await settlePayment(data.reference, event === "payment.success" ? "paid" : "failed", data.amount === undefined ? undefined : Number(data.amount));
    await saveRecord({
      event,
      reference: data.reference,
      paymentId: data.id,
      amount: Number(data.amount),
      receivedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[webhook]", data.reference, error);
    // Um erro faz o PaySuite tentar de novo mais tarde.
    return Response.json({ error: "NOT_SAVED" }, { status: 500 });
  }
  return Response.json({ ok: true });
}
