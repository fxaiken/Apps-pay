import type { Metadata } from "next";
import { L } from "@/components/site/bits";
import { tx } from "@/lib/store/i18n";
import { getLang } from "@/lib/store/request";
import { pageMeta } from "@/lib/store/seo";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("/privacy", (await getLang()) === "pt" ? "Privacidade" : "Privacy");
}

export default async function PrivacyPage() {
  const t = tx(await getLang());
  const parts: [string, string][] = [
    [t("Encomendas", "Orders"), t("Guardamos o nome, o contacto, a morada e o que compraste, para entregar e dar apoio. O pagamento é feito na página do PaySuite ou combinado connosco no Instagram: nunca vemos nem guardamos o número do teu cartão.", "We keep your name, contact details, address and what you bought, so we can deliver and help. You pay on PaySuite’s page or arrange it with us on Instagram: we never see or store your card number.")],
    [t("Conta", "Account"), t("Email, nome, moradas, favoritos e avisos. A palavra-passe é guardada de forma que nem nós a conseguimos ler. Podes apagar a conta em Perfil; as encomendas ficam registadas, sem ligação a ela.", "Email, name, addresses, saved items and notices. Your password is stored so that not even we can read it. You can delete the account under Profile; orders stay on record, no longer linked to it.")],
    [t("Emails", "Emails"), t("Só escrevemos sobre lançamentos ou carrinhos por acabar a quem marcou a caixa para isso. Todos esses emails têm um link para sair. Os emails sobre uma encomenda são enviados sempre.", "We only write about releases or unfinished bags to people who ticked the box. Every one of those emails has a link to leave. Emails about an order are always sent.")],
    [t("Visitas", "Visits"), t("Contamos visitas sem cookies de seguimento. O identificador muda todos os dias e não permite saber quem és. Se o teu navegador pedir para não ser seguido, não contamos.", "We count visits without tracking cookies. The identifier changes every day and can’t tell us who you are. If your browser asks not to be tracked, we don’t count you.")],
    [t("No teu navegador", "In your browser"), t("O carrinho, os favoritos, a moeda e as peças vistas ficam guardados no próprio navegador. Usamos cookies só para manter a sessão iniciada e reconhecer a encomenda quando voltas do pagamento.", "Your bag, saved items, currency and viewed pieces are kept in the browser itself. We use cookies only to keep you signed in and to recognise your order when you come back from paying.")],
    [t("Assistente", "Assistant"), t("Quando usas o assistente, as perguntas são enviadas à Anthropic para gerar a resposta. Não escrevas dados pessoais.", "When you use the assistant, your questions are sent to Anthropic to generate the answer. Don’t share personal details.")],
  ];
  return (
    <div className="tone tone-cream pad pt-10 pb-24 lg:pt-14">
      <h1 className="wide wide-lg mb-10">{t("Privacidade", "Privacy")}</h1>
      <dl className="max-w-4xl">{parts.map(([name, text]) => <div key={name} className="line border-t py-6 sm:grid sm:grid-cols-[14rem_1fr] sm:gap-8"><dt className="font-semibold">{name}</dt><dd className="mt-1 sm:mt-0">{text}</dd></div>)}</dl>
      <p className="mt-6">{t("Para ver, corrigir ou apagar os teus dados,", "To see, correct or delete your data,")} <L href="/support#contacto" className="link">{t("fala connosco", "contact us")}</L>.</p>
    </div>
  );
}
