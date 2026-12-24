import type { Metadata } from "next";
import { Assistant } from "@/components/site/assistant";
import { L } from "@/components/site/bits";
import { ActionForm, Field } from "@/components/site/form";
import { countryName } from "@/components/site/zones";
import { money, pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { pageMeta } from "@/lib/store/seo";
import { sendMessage, trackOrder } from "../account/actions";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("/support", (await getLang()) === "pt" ? "Apoio" : "Support");
}

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const [lang, store, { ref }] = await Promise.all([getLang(), getStore(), searchParams]);
  const t = tx(lang);
  const { settings } = store;
  const zones = store.docs.zone.filter((z) => z.active);
  const countries = [...new Set(zones.map((z) => z.country))];
  const ai = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  const section = "line scroll-mt-20 border-t py-12 lg:grid lg:grid-cols-12 lg:gap-8 lg:py-16";
  return (
    <div className="tone tone-cream pad pt-10 pb-16 lg:pt-14">
      <h1 className="wide wide-lg mb-10">{t("Apoio", "Support")}</h1>
      <section id="track" className={section} aria-labelledby="h-track">
        <h2 id="h-track" className="wide wide-md mb-5 lg:col-span-4">{t("Seguir encomenda", "Track an order")}</h2>
        <ActionForm action={trackOrder} submit={t("Ver estado", "See status")} className="max-w-xl lg:col-span-8">
          <Field label={t("Referência (começa por ENC)", "Reference (starts with ENC)")} name="ref" defaultValue={ref} required />
          <Field label={t("Email da compra", "Email used to order")} name="email" type="email" autoComplete="email" required />
        </ActionForm>
      </section>
      <section id="entregas" className={section} aria-labelledby="h-del">
        <h2 id="h-del" className="wide wide-md mb-5 lg:col-span-4">{t("Entregas", "Delivery")}</h2>
        <div className="lg:col-span-8">
          {countries.map((c) => (
            <table key={c} className="mb-8 w-full max-w-2xl text-left">
              <caption className="pb-2 text-left font-semibold">{countryName(c, lang)}</caption>
              <thead className="sr-only"><tr><th>{t("Destino", "Destination")}</th><th>{t("Prazo", "Timing")}</th><th>{t("Custo", "Cost")}</th></tr></thead>
              <tbody>{zones.filter((z) => z.country === c).map((z) => <tr key={z.id} className="line border-t"><th scope="row" className="py-2.5 pr-3 font-normal">{z.region}</th><td className="quiet pr-3">{pick(lang, z.eta)}</td><td className="num text-right">{money(z.fee, lang)}</td></tr>)}</tbody>
            </table>
          ))}
          {!zones.some((z) => pick(lang, z.eta)) && <p className="quiet">{t("O prazo depende do destino. Pergunta-nos antes de comprar se tiveres uma data em mente.", "Timing depends on where you are. Ask us before you buy if you have a date in mind.")}</p>}
        </div>
      </section>
      <section id="devolucoes" className={section} aria-labelledby="h-ret">
        <h2 id="h-ret" className="wide wide-md mb-5 lg:col-span-4">{t("Devoluções", "Returns")}</h2>
        <p className="lead max-w-xl lg:col-span-8">{t("Pede a devolução na tua conta, em", "Ask for a return in your account, under")} <L href="/account/returns" className="link">{t("Devoluções", "Returns")}</L>. {t("Se compraste como convidado, escreve-nos aqui em baixo com a referência.", "If you checked out as a guest, write to us below with the reference.")}</p>
      </section>
      {ai && <section id="assistente" className={section} aria-labelledby="h-ai"><h2 id="h-ai" className="wide wide-md mb-5 lg:col-span-4">{t("Perguntar ao assistente", "Ask the assistant")}</h2><div className="lg:col-span-8"><Assistant /></div></section>}
      <section id="contacto" className={section} aria-labelledby="h-con">
        <div className="mb-5 lg:col-span-4">
          <h2 id="h-con" className="wide wide-md">{t("Falar connosco", "Contact us")}</h2>
          {settings.supportEmail && <p className="mt-3"><a href={`mailto:${settings.supportEmail}`} className="link">{settings.supportEmail}</a></p>}
          {settings.whatsapp && <p className="mt-2"><a href={`https://wa.me/${settings.whatsapp.replace(/\D/g, "")}`} className="link" target="_blank" rel="noopener">WhatsApp {settings.whatsapp}</a></p>}
        </div>
        <ActionForm action={sendMessage} submit={t("Enviar", "Send")} hideOnOk className="max-w-xl lg:col-span-8">
          <Field label={t("Nome", "Name")} name="name" autoComplete="name" />
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Field label={t("Referência da encomenda", "Order reference")} name="order" optional={t("opcional", "optional")} />
          <label className="block"><span className="text-sm">{t("Mensagem", "Message")}</span><textarea name="body" required rows={5} maxLength={3000} className="field" /></label>
        </ActionForm>
      </section>
    </div>
  );
}
