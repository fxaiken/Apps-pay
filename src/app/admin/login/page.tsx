import Image from "next/image";
import { redirect } from "next/navigation";
import { ActionForm, Field } from "@/components/site/form";
import { getStaff, ownerId } from "@/lib/store/auth";
import { brand } from "@/lib/store/config";
import { getDb } from "@/lib/store/db";
import { staffLogin } from "../actions";

export default async function LoginPage() {
  if (await getStaff()) redirect("/admin");
  const db = Boolean(await getDb());
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-5 py-12">
      <Image src={brand.logo} alt={brand.mark} width={1000} height={205} unoptimized className="h-auto w-56" />
      <h1>Painel</h1>
      {!db && <p role="alert" className="box">Falta a base de dados. Define DATABASE_URL e volta a publicar o site.</p>}
      {!ownerId() && <p role="alert" className="box">Ainda não há dono. Define ADMIN_EMAIL e ADMIN_PASSWORD nas variáveis de ambiente.</p>}
      <ActionForm action={staffLogin} submit="Entrar">
        <Field label="Email" name="email" type="email" autoComplete="username" required />
        <Field label="Senha" name="password" type="password" autoComplete="current-password" required />
      </ActionForm>
    </main>
  );
}
