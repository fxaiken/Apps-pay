import type { Metadata } from "next";
import { L } from "@/components/site/bits";
import { InstagramStep } from "@/components/site/instagram";
import { Paid } from "@/components/site/paid";
import { money, tx } from "@/lib/store/i18n";
import { IG, instagramProfile } from "@/lib/store/instagram";
import { orderByPayment, settlePayment } from "@/lib/store/orders";
import { getPayment, paymentsAvailable } from "@/lib/store/paysuite";
import { cookieValue, getLang, getStore } from "@/lib/store/request";

export const metadata: Metadata = { title: "Encomenda", robots: { index: false } };

export default async function ThankYouPage() {
  const lang = await getLang();
  const t = tx(lang);
  // Voltar do PaySuite não prova que se pagou: o estado vem da API ou do aviso assinado que já recebemos.
  const id = await cookieValue("pedido");
  const payment = id && !id.startsWith(IG) && paymentsAvailable() ? await getPayment(id).catch(() => null) : null;
  const order = id ? await orderByPayment(id).catch(() => null) : null;
  const reference = payment?.reference ?? order?.id;
  const state = payment?.status === "completed" || order?.payment === "paid" ? "paid" : payment?.status === "failed" || order?.payment === "failed" ? "failed" : "waiting";
  // Se o aviso automático do PaySuite se atrasar, a encomenda fica certa na mesma.
  if (payment?.status === "completed") await settlePayment(payment.reference, "paid").catch((error) => console.error("[obrigado]", error));
  const profile = order?.manual && state === "waiting" ? instagramProfile((await getStore()).settings.instagram) : "";
  if (order && profile) {
    const items = order.data.items.map((i) => `${i.qty} × ${i.name}, ${[i.color, i.size].filter(Boolean).join(", ")}`).join("\n");
    return (
      <div className="tone tone-cream pad flex min-h-[75dvh] flex-col items-start justify-center gap-6 py-16">
        <Paid />
        <h1 className="bone bone-lg">{t("Falta pagar", "One step left")}</h1>
        <p className="lead max-w-xl">{t("A encomenda está registada e as peças ficam guardadas durante 24 horas. Envia-nos esta mensagem no Instagram para combinarmos o pagamento.", "Your order is registered and we’ll hold the pieces for 24 hours. Send us this message on Instagram to arrange payment.")}</p>
        <InstagramStep profile={profile} message={`${t("Olá! Quero pagar a encomenda", "Hi! I’d like to pay for order")} ${order.id}.\n${items}\nTotal: ${money(order.total, lang)}`} />
        <L href={`/support?ref=${order.id}#track`} className="link inline-flex min-h-11 items-center">{t("Seguir encomenda", "Track the order")}</L>
      </div>
    );
  }
  const copy = {
    paid: [t("Está feito", "It’s done"), t("Pagamento confirmado. Vamos preparar a encomenda.", "Payment confirmed. We’ll get your order ready.")],
    waiting: [t("A confirmar", "Confirming"), t("Ainda não recebemos a confirmação do pagamento. Atualiza a página daqui a pouco.", "We haven’t received your payment confirmation yet. Refresh this page shortly.")],
    failed: [t("Não foi pago", "Not paid"), t("O pagamento não ficou concluído. O que escolheste continua à tua espera.", "The payment wasn’t completed. What you chose is still waiting for you.")],
  }[state];
  return (
    <div className="tone tone-cream pad flex min-h-[75dvh] flex-col items-start justify-center gap-6 py-20">
      {state === "paid" && <Paid />}
      <h1 className="bone bone-lg">{copy[0]}</h1>
      <p className="lead">{copy[1]}</p>
      {reference && <p>{t("Referência", "Reference")}: <strong>{reference}</strong></p>}
      <div className="flex flex-wrap gap-3">
        {state === "paid" && reference && <L href={`/support?ref=${reference}#track`} className="btn">{t("Seguir encomenda", "Track the order")}</L>}
        {state === "failed" && <L href="/checkout" className="btn">{t("Tentar de novo", "Try again")}</L>}
        <L href="/shop" className="btn btn-ghost">{t("Voltar à loja", "Back to the shop")}</L>
      </div>
    </div>
  );
}
