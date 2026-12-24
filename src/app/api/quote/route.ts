import { findZone, orderLines } from "@/lib/store/order";
import { promoUses } from "@/lib/store/orders";
import { makeQuote } from "@/lib/store/quote";
import { getStore } from "@/lib/store/request";
import { related } from "@/lib/store/search";
import { allow } from "@/lib/store/db";
import { clientIp } from "@/lib/store/request";

export async function POST(request: Request) {
  const input = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!input) return Response.json({ error: "INVALID" }, { status: 400 });
  const str = (key: string) => (typeof input[key] === "string" ? (input[key] as string).slice(0, 80) : "");
  const promo = str("promo");
  // Impede que se adivinhem códigos por tentativas.
  if (promo && !(await allow(`promo:${await clientIp()}`, 120, 3600))) return Response.json({ error: "TOO_MANY" }, { status: 429 });
  const store = await getStore();
  const zone = findZone(store.docs.zone, str("country"), str("region"));
  const quote = makeQuote(store, orderLines(input), input.lang === "en" ? "en" : "pt", { code: promo, uses: await promoUses(promo) }, zone);
  const inBag = store.products.filter((p) => quote.lines.some((l) => l.id === p.id));
  const suggestions = inBag.length
    ? related(store.products.filter((p) => p.buyable), inBag, 2).map((p) => ({ id: p.id, name: p.name, price: p.price, image: p.variants.find((v) => !v.soldOut)?.images[0]?.src ?? "" }))
    : [];
  return Response.json({ ...quote, suggestions });
}
