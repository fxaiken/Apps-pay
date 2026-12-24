import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/store/auth";
import { siteUrl } from "@/lib/store/content";
import { brand } from "@/lib/store/config";
import { allow } from "@/lib/store/db";
import { buildOrder, type OrderError } from "@/lib/store/order";
import { createOrder, promoUses, reserve, unreserve } from "@/lib/store/orders";
import { createPayment, paymentsAvailable } from "@/lib/store/paysuite";
import { saveRecord } from "@/lib/store/records";
import { clientIp, getStore, sameOrigin } from "@/lib/store/request";

function fail(error: OrderError | "PAYMENT_FAILED" | "TOO_MANY", status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: NextRequest) {
  if (!paymentsAvailable()) return fail("CHECKOUT_UNAVAILABLE", 503);
  if (!(await sameOrigin())) return fail("INVALID_ORDER", 403);
  if (!(await allow(`checkout:${await clientIp()}`, 20, 3600))) return fail("TOO_MANY", 429);

  const input: unknown = await request.json().catch(() => null);
  if (!input || typeof input !== "object") return fail("INVALID_ORDER", 400);
  const fields = input as Record<string, unknown>;
  const store = await getStore();
  const result = buildOrder(fields, store, await promoUses(typeof fields.promo === "string" ? fields.promo : ""));
  if (!result.ok) return fail(result.error, 422);
  const { order } = result;

  // O PaySuite só aceita letras e números na referência.
  const reference = `ENC${Date.now().toString(36)}${randomBytes(4).toString("hex")}`.toUpperCase();
  const site = process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL ? siteUrl() : request.nextUrl.origin;
  if (!(await reserve(order.items))) return fail("INSUFFICIENT_STOCK", 422);
  try {
    const payment = await createPayment({
      amount: order.total,
      reference,
      description: `${brand.name}: ${order.itemName}${order.size ? ` ${order.size}` : ""}`.slice(0, 125),
      return_url: `${site}${order.lang === "en" ? "/en" : ""}/checkout/obrigado`,
      webhook_url: `${site}/api/paysuite/webhook`,
    });
    await saveRecord({ event: "order.created", reference, paymentId: payment.id, createdAt: new Date().toISOString(), ...order });
    await createOrder(reference, payment.id, (await getUser())?.id ?? null, order, typeof fields.cartId === "string" ? fields.cartId : "");

    const response = NextResponse.json({ checkoutUrl: payment.checkoutUrl });
    response.cookies.set("pedido", payment.id, { httpOnly: true, sameSite: "lax", secure: site.startsWith("https:"), path: "/", maxAge: 60 * 60 * 24 });
    return response;
  } catch (error) {
    await unreserve(order.items);
    console.error("[checkout]", reference, error);
    return fail("PAYMENT_FAILED", 502);
  }
}
