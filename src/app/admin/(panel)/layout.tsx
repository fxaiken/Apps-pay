import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaff, type Perm } from "@/lib/store/auth";
import { SCHEMAS } from "@/lib/store/schema";
import { staffLogout } from "../actions";

const GROUPS: { title: string; links: [string, string, Perm][] }[] = [
  { title: "Vendas", links: [["Encomendas e entregas", "/admin/orders", "orders"], ["Devoluções", "/admin/returns", "orders"], ["Inventário", "/admin/inventory", "content"], ["Clientes", "/admin/customers", "customers"], ["Mensagens", "/admin/messages", "customers"]] },
  { title: "Conteúdo", links: [...(["product", "collection", "episode", "article"] as const).map((k): [string, string, Perm] => [SCHEMAS[k].title, `/admin/content/${k}`, "content"]), ["Fotografias", "/admin/media", "content"], ["Avaliações", "/admin/reviews", "content"]] },
  { title: "Marketing", links: [...(["promo", "landing", "banner", "benefit"] as const).map((k): [string, string, Perm] => [SCHEMAS[k].title, `/admin/content/${k}`, "marketing"]), ["Avisos e newsletter", "/admin/notices", "marketing"]] },
  { title: "Loja", links: [["Definições e blackout", "/admin/content/settings/main", "settings"], ["Entregas e portes", "/admin/content/zone", "settings"], ["Equipa", "/admin/team", "team"]] },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const staff = await getStaff();
  if (!staff) redirect("/admin/login");
  const menu = (
    <nav aria-label="Painel" className="flex flex-col gap-5">
      <Link href="/admin" className="font-semibold">Resumo</Link>
      {GROUPS.map((g) => {
        const links = g.links.filter(([, , perm]) => staff.perms.includes(perm));
        return links.length > 0 && <div key={g.title}><p className="quiet text-sm">{g.title}</p><ul>{links.map(([name, href]) => <li key={href}><Link href={href} className="inline-flex min-h-9 items-center hover:underline">{name}</Link></li>)}</ul></div>;
      })}
      <form action={staffLogout}><p className="quiet text-sm">{staff.name}</p><button type="submit" className="link min-h-9">Sair</button></form>
      <Link href="/" className="link">Ver o site</Link>
    </nav>
  );
  return (
    <div className="lg:grid lg:grid-cols-[15rem_1fr]">
      <details className="border-b border-[#d9d6ce] bg-white px-4 lg:hidden"><summary className="flex min-h-12 cursor-pointer items-center font-semibold">Menu do painel</summary><div className="pb-5">{menu}</div></details>
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-r border-[#d9d6ce] bg-white p-5 lg:block"><p className="mb-6 font-bold">NIGHTRAID™</p>{menu}</aside>
      <main className="min-w-0 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
