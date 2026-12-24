import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, Field } from "@/components/site/form";
import { L } from "@/components/site/bits";
import { getUser, googleReady } from "@/lib/store/auth";
import { href, pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { signIn, signUp } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLang()) === "pt" ? "Entrar" : "Sign in", robots: { index: false } };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const [lang, user, store, { e }] = await Promise.all([getLang(), getUser(), getStore(), searchParams]);
  if (user) redirect(href(lang, "/account"));
  const t = tx(lang);
  return (
    <div className="tone tone-cream pad grid gap-14 pt-10 pb-24 lg:grid-cols-2 lg:gap-20 lg:pt-16">
      <section>
        <h1 className="wide wide-lg mb-8">{t("Entrar", "Sign in")}</h1>
        {e === "google" && <p role="alert" className="mb-5 font-semibold">{t("Não foi possível entrar com o Google. Tenta de novo.", "We couldn’t sign you in with Google. Try again.")}</p>}
        {googleReady() && <a href={`/api/auth/google?lang=${lang}`} className="btn btn-ghost mb-8 w-full max-w-md">{t("Continuar com o Google", "Continue with Google")}</a>}
        <ActionForm action={signIn} submit={t("Entrar", "Sign in")} className="max-w-md">
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Field label={t("Palavra-passe", "Password")} name="password" type="password" autoComplete="current-password" required />
        </ActionForm>
        <L href="/account/reset" className="link inline-flex min-h-11 items-center">{t("Esqueci-me da palavra-passe", "I forgot my password")}</L>
      </section>
      <section className="line border-t pt-10 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-20">
        <h2 className="wide wide-lg mb-4">{t("Criar conta", "Join")}</h2>
        <ul className="mb-8 max-w-md space-y-1">{store.docs.benefit.filter((b) => b.active).map((b) => <li key={b.id}>{pick(lang, b.title)}</li>)}</ul>
        <ActionForm action={signUp} submit={t("Criar conta", "Create account")} className="max-w-md">
          <Field label={t("Nome", "Name")} name="name" autoComplete="name" required />
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Field label={t("Palavra-passe (10 caracteres ou mais)", "Password (10 characters or more)")} name="password" type="password" autoComplete="new-password" minLength={10} required />
        </ActionForm>
        <p className="quiet max-w-md text-sm">{t("Não precisas de conta para comprar.", "You don’t need an account to shop.")} <L href="/privacy" className="link">{t("Privacidade", "Privacy")}</L></p>
      </section>
    </div>
  );
}
