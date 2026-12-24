import "server-only";
import type { Rates } from "./i18n";

/** Taxas reais, atualizadas todos os dias. Fonte: https://www.exchangerate-api.com */
const URL = process.env.RATES_API_URL || "https://open.er-api.com/v6/latest/MZN";
let failedAt = 0;

/** Vazio se o serviço falhar: nesse caso o site mostra só meticais. */
export async function getRates(): Promise<Rates> {
  if (Date.now() - failedAt < 5 * 60_000) return {};
  try {
    const res = await fetch(URL, { next: { revalidate: 43_200 }, signal: AbortSignal.timeout(3_000) });
    const json = (await res.json()) as { rates?: Record<string, number> };
    const { EUR, USD } = json.rates ?? {};
    if (!res.ok || !(EUR > 0) || !(USD > 0)) throw new Error("resposta inesperada");
    return { EUR, USD };
  } catch {
    failedAt = Date.now();
    return {};
  }
}
