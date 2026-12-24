import { ActionForm, Field } from "@/components/site/form";
import { PERMS, requireStaff, type Perm } from "@/lib/store/auth";
import { rows } from "@/lib/store/db";
import { saveMember } from "../../actions";

const NAMES: Record<Perm, string> = { content: "Produtos, stock e conteúdo", orders: "Encomendas, devoluções e números de vendas", customers: "Clientes e mensagens", marketing: "Promoções e avisos", settings: "Definições, blackout e portes", team: "Equipa" };

function Perms({ own, on = [] }: { own: Perm[]; on?: string[] }) {
  return <fieldset><legend className="text-sm">Pode mexer em</legend>{PERMS.filter((p) => own.includes(p)).map((p) => <label key={p} className="flex min-h-9 items-center gap-2"><input type="checkbox" name="perm" value={p} defaultChecked={on.includes(p)} className="size-4" />{NAMES[p]}</label>)}</fieldset>;
}

export default async function TeamPage() {
  const staff = await requireStaff("team");
  const list = await rows("SELECT * FROM staff ORDER BY created_at");
  return (
    <div className="flex max-w-3xl flex-col gap-5"><div><h1>Equipa</h1><p className="quiet mt-2">Cada pessoa entra com o seu email e só vê o que lhe deres. A conta do dono é definida nas variáveis ADMIN_EMAIL e ADMIN_PASSWORD.</p></div>
      {list.map((m) => (
        <section key={String(m.id)} className="box"><h2>{String(m.name || m.email)}{!m.active && " (sem acesso)"}</h2><p className="quiet mb-3 text-sm">{String(m.email)}</p>
          {m.id === staff.id ? <p>Esta conta é a tua.</p> : <ActionForm action={saveMember} submit="Guardar"><input type="hidden" name="id" value={String(m.id)} /><Perms own={staff.perms} on={JSON.parse(String(m.perms)) as string[]} /><label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={Boolean(m.active)} className="size-4" />Tem acesso ao painel</label><Field label="Nova senha (vazio = manter)" name="password" type="password" autoComplete="new-password" minLength={12} /></ActionForm>}
        </section>
      ))}
      <section className="box"><h2 className="mb-3">Juntar uma pessoa</h2><ActionForm action={saveMember} submit="Juntar"><Field label="Nome" name="name" required /><Field label="Email" name="email" type="email" autoComplete="off" required /><Field label="Senha (12 caracteres ou mais)" name="password" type="password" autoComplete="new-password" minLength={12} required /><Perms own={staff.perms} /></ActionForm></section>
    </div>
  );
}
