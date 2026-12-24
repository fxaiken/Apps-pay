import type { Metadata } from "next";
import { ActionForm } from "@/components/site/form";
import { tx } from "@/lib/store/i18n";
import { getLang } from "@/lib/store/request";
import { verifyEmail } from "../actions";

export const metadata: Metadata = { title: "Email", robots: { index: false }, referrer: "no-referrer" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const [lang, { t: token }] = await Promise.all([getLang(), searchParams]);
  const t = tx(lang);
  return (
    <div className="tone tone-cream pad min-h-[70dvh] pt-10 pb-24 lg:pt-16">
      <h1 className="wide wide-lg mb-8">{t("Confirmar email", "Confirm email")}</h1>
      <ActionForm action={verifyEmail} submit={t("Confirmar", "Confirm")} hideOnOk><input type="hidden" name="token" value={token ?? ""} /></ActionForm>
    </div>
  );
}
