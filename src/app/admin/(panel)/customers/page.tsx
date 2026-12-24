import { requireStaff } from "@/lib/store/auth";
import { rows } from "@/lib/store/db";
import { day, money } from "@/lib/store/i18n";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireStaff("customers");
  const q = ((await searchParams).q ?? "").trim().toLowerCase().slice(0, 100);
  const like = `%${q}%`;
  // Inclui quem comprou sem conta.
  const list = await rows(
    `SELECT p.email, MAX(p.name) name, MAX(p.joined) joined, (SELECT COUNT(*) FROM orders o WHERE o.email=p.email AND o.payment='paid') n, (SELECT COALESCE(SUM(total),0) FROM orders o WHERE o.email=p.email AND o.payment='paid') spent
     FROM (SELECT email, name, created_at joined FROM users UNION ALL SELECT email, json_extract(data,'$.firstName')||' '||json_extract(data,'$.lastName'), NULL FROM orders) p
     WHERE LOWER(p.email) LIKE ? OR LOWER(p.name) LIKE ? GROUP BY p.email ORDER BY spent DESC, p.email LIMIT 200`, [like, like]);
  return (
    <>
      <h1>Clientes</h1>
      <form className="my-4 flex max-w-lg gap-2"><input type="search" name="q" defaultValue={q} aria-label="Procurar por nome ou email" placeholder="Nome ou email" className="field" /><button className="btn">Procurar</button></form>
      {list.length === 0 ? <p className="box">{q ? "Ninguém com esse nome ou email." : "Ainda não há clientes."}</p> : <div className="box scroll"><table><thead><tr><th>Cliente</th><th>Conta</th><th>Compras pagas</th><th>Total</th></tr></thead><tbody>{list.map((c) => <tr key={String(c.email)}><td>{String(c.name ?? "")}<br /><a href={`mailto:${c.email}`} className="link text-sm">{String(c.email)}</a></td><td>{c.joined ? `Desde ${day(String(c.joined), "pt")}` : "Sem conta"}</td><td>{Number(c.n)}</td><td>{money(Number(c.spent))}</td></tr>)}</tbody></table></div>}
    </>
  );
}
