import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { brand } from "@/lib/store/config";
import { buildOrder, type OrderError } from "@/lib/store/order";
import { createPayment, paymentsAvailable } from "@/lib/store/paysuite";
import { saveRecord } from "@/lib/store/records";

function siteUrl(request: NextRequest): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercel ? `https://${vercel}` : request.nextUrl.origin;
}

function fail(error: OrderError | "PAYMENT_FAILED", status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: NextRequest) {
  if (!paymentsAvailable()) return fail("CHECKOUT_UNAVAILABLE", 503);

  const input: unknown = await request.json().catch(() => null);
  if (!input || typeof input !== "object") return fail("INVALID_ORDER", 400);
  const result = buildOrder(input as Record<string, unknown>);
  if (!result.ok) return fail(result.error, 422);
  const { order } = result;

  // O PaySuite só aceita letras e números na referência.
  const reference = `ENC${Date.now().toString(36)}${randomBytes(4).toString("hex")}`.toUpperCase();
  const site = siteUrl(request);
  try {
    const payment = await createPayment({
      amount: order.total,
      reference,
      description: `${brand.name}: ${order.itemName}${order.size ? ` ${order.size}` : ""}`.slice(0, 125),
      return_url: `${site}/checkout/obrigado`,
      webhook_url: `${site}/api/paysuite/webhook`,
    });
    await saveRecord({ event: "order.created", reference, paymentId: payment.id, createdAt: new Date().toISOString(), ...order });

    const response = NextResponse.json({ checkoutUrl: payment.checkoutUrl });
    response.cookies.set("pedido", payment.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: site.startsWith("https:"),
      path: "/checkout",
      maxAge: 60 * 60 * 24,
    });
    return response;
  } catch (error) {
    console.error("[checkout]", reference, error);
    return fail("PAYMENT_FAILED", 502);
  }
}
