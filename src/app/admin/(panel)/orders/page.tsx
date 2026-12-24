import Link from "next/link";
import { requireStaff } from "@/lib/store/auth";
import { day, money } from "@/lib/store/i18n";
import { listOrders, PAYMENT, STATUS } from "@/lib/store/orders";

const FILTERS = [["open", "Por enviar"], ["shipped", "A caminho"], ["pending", "Por pagar"], ["done", "Concluídas"], ["all", "Todas"]];

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await requireStaff("orders");
  const filter = (await searchParams).ver ?? "open";
  const orders = await listOrders(filter);
  return (
    <>
      <h1>Encomendas</h1>
      <nav aria-label="Filtrar" className="my-4 flex flex-wrap gap-x-5 gap-y-2">{FILTERS.map(([v, name]) => <Link key={v} href={`/admin/orders?ver=${v}`} aria-current={v === filter ? "page" : undefined} className={v === filter ? "font-semibold" : "link"}>{name}</Link>)}</nav>
      {orders.length === 0 ? <p className="box">Não há encomendas aqui.</p> : (
        <div className="box scroll"><table><thead><tr><th>Encomenda</th><th>Cliente</th><th>Artigos</th><th>Total</th><th>Pagamento</th><th>Entrega</th></tr></thead>
          <tbody>{orders.map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`} className="link font-semibold">{o.id}</Link><br /><span className="quiet text-sm">{day(o.createdAt, "pt", true)}</span></td><td>{o.data.firstName} {o.data.lastName}<br /><span className="quiet text-sm">{o.data.province}</span></td><td>{o.data.itemName}</td><td>{money(o.total)}</td><td>{PAYMENT[o.payment].pt}</td><td>{STATUS[o.status].pt}</td></tr>)}</tbody>
        </table></div>
      )}
    </>
  );
}
