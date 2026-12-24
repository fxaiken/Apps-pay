import type { Metadata } from "next";
import { ActionForm, Field } from "@/components/site/form";
import { tx } from "@/lib/store/i18n";
import { getLang } from "@/lib/store/request";
import { requestReset, resetPassword } from "../actions";

export const metadata: Metadata = { title: "Reset", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const [lang, { t: token }] = await Promise.all([getLang(), searchParams]);
  const t = tx(lang);
  return (
    <div className="tone tone-cream pad min-h-[70dvh] pt-10 pb-24 lg:pt-16">
      <h1 className="wide wide-lg mb-8">{t("Nova palavra-passe", "New password")}</h1>
      {token ? (
        <ActionForm action={resetPassword} submit={t("Guardar e entrar", "Save and sign in")} className="max-w-md">
          <input type="hidden" name="token" value={token} />
          <Field label={t("Palavra-passe (10 caracteres ou mais)", "Password (10 characters or more)")} name="password" type="password" autoComplete="new-password" minLength={10} required />
        </ActionForm>
      ) : (
        <ActionForm action={requestReset} submit={t("Enviar link", "Send link")} hideOnOk className="max-w-md"><Field label="Email" name="email" type="email" autoComplete="email" required /></ActionForm>
      )}
    </div>
  );
}
