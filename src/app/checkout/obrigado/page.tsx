import type { Metadata } from "next";
import { cookies } from "next/headers";
import { CheckoutHeader, StoreShell, display } from "@/components/store/ui";
import { brand } from "@/lib/store/config";
import { getPayment, paymentsAvailable } from "@/lib/store/paysuite";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: `Encomenda · ${brand.name}`, robots: { index: false } };

const COPY = {
  paid: {
    title: "Obrigado · Thank you",
    pt: "Pagamento confirmado. Vamos preparar a sua encomenda.",
    en: "Payment confirmed. We’ll get your order ready.",
  },
  waiting: {
    title: "A confirmar · Confirming",
    pt: "Ainda não recebemos a confirmação do pagamento. Atualize a página daqui a pouco.",
    en: "We haven’t received your payment confirmation yet. Refresh this page shortly.",
  },
  failed: {
    title: "Não pago · Not paid",
    pt: "O pagamento não foi concluído. Volte à loja para tentar de novo.",
    en: "The payment wasn’t completed. Go back to the shop to try again.",
  },
};

export default async function ThankYouPage() {
  // Voltar do PaySuite não prova que se pagou: o estado vem sempre da API.
  const id = (await cookies()).get("pedido")?.value;
  const payment = id && paymentsAvailable() ? await getPayment(id).catch(() => null) : null;
  const copy = payment?.status === "completed" ? COPY.paid : payment?.status === "failed" ? COPY.failed : COPY.waiting;

  return (
    <StoreShell>
      <CheckoutHeader />
      <main className="mx-auto flex max-w-xl flex-col items-center gap-5 px-5 py-20 text-center">
        <h1 className={cn(display.className, "text-4xl uppercase leading-none")}>{copy.title}</h1>
        <p lang="pt">{copy.pt}</p>
        <p lang="en" className="text-neutral-400">{copy.en}</p>
        {payment && <p className="text-sm text-neutral-400">Referência · Reference: {payment.reference}</p>}
      </main>
    </StoreShell>
  );
}
