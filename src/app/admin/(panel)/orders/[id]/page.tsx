import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Field } from "@/components/site/form";
import { requireStaff } from "@/lib/store/auth";
import { day, money } from "@/lib/store/i18n";
import { mailReady } from "@/lib/store/mail";
import { getOrder, PAYMENT, STATUS } from "@/lib/store/orders";
import { updateOrder, updatePayment } from "../../../actions";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("orders");
  const order = await getOrder((await params).id);
  if (!order) notFound();
  const d = order.data;
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <div><Link href="/admin/orders" className="link">Encomendas</Link><h1>{order.id}</h1><p>{day(order.createdAt, "pt", true)} · {PAYMENT[order.payment].pt} · {STATUS[order.status].pt}</p></div>
      <section className="box"><h2>Artigos</h2><div className="scroll"><table><tbody>
        {d.items.map((i) => <tr key={i.sku + i.size}><td>{i.name}<br /><span className="quiet text-sm">{i.sku}</span></td><td>{i.color}{i.size && `, ${i.size}`}</td><td>{i.qty}</td><td className="text-right">{money(i.price * i.qty)}</td></tr>)}
        {d.discount > 0 && <tr><td colSpan={3}>Desconto ({d.promo})</td><td className="text-right">−{money(d.discount)}</td></tr>}
        <tr><td colSpan={3}>Portes</td><td className="text-right">{money(d.shipping)}</td></tr><tr><td colSpan={3}><strong>Total</strong></td><td className="text-right"><strong>{money(order.total)}</strong></td></tr>
      </tbody></table></div></section>
      <section className="box"><h2>Entregar a</h2><p className="mt-2">{d.firstName} {d.lastName}<br />{d.address}{d.address2 && `, ${d.address2}`}<br />{d.city}{d.postalCode && `, ${d.postalCode}`}, {d.province}, {d.country}</p><p className="mt-2"><a href={`tel:${d.phone}`} className="link">{d.phone}</a>, <a href={`mailto:${d.email}`} className="link">{d.email}</a></p>{d.notes && <p className="mt-2">Nota: {d.notes}</p>}</section>
      {order.manual && order.payment !== "paid" && order.payment !== "refunded" && order.status !== "cancelled" && <section className="box"><h2>Pagamento pelo Instagram</h2><p className="my-2">O cliente fala contigo no Instagram com a referência {order.id}. Marca como paga só depois de veres {money(order.total)} na tua conta. O stock fica reservado 24 horas.</p><ActionForm action={updatePayment} submit="Já recebi o pagamento" confirm={`Confirmas que recebeste ${money(order.total)}?`}><input type="hidden" name="id" value={order.id} /><input type="hidden" name="payment" value="paid" /></ActionForm></section>}
      <section className="box"><h2>Entrega</h2>
        <p className="quiet my-2">{mailReady() ? "O cliente recebe um email quando passa a “A caminho” e a “Entregue”." : "O serviço de email não está ligado: avisa o cliente tu."}</p>
        <ActionForm action={updateOrder} submit="Guardar">
          <input type="hidden" name="id" value={order.id} />
          <label className="block"><span className="text-sm">Estado</span><select key={order.status} name="status" defaultValue={order.status} className="field max-w-xs">{Object.entries(STATUS).map(([v, n]) => <option key={v} value={v}>{n.pt}</option>)}</select></label>
          <Field label="Seguimento (código ou link)" name="tracking" defaultValue={order.tracking} />
          <label className="flex items-center gap-2"><input type="checkbox" name="restock" className="size-4" />Se cancelar, devolver os artigos ao stock</label>
        </ActionForm>
      </section>
      {order.payment === "paid" && <section className="box"><h2>Reembolso</h2><p className="my-2">{order.manual ? "Devolve primeiro o dinheiro ao cliente." : "Faz primeiro o reembolso na PaySuite."} Aqui só fica o registo.</p><ActionForm action={updatePayment} submit="Já reembolsei" ghost confirm="Confirmas que o dinheiro já foi devolvido?"><input type="hidden" name="id" value={order.id} /><input type="hidden" name="payment" value="refunded" /></ActionForm></section>}
      {order.payment === "mismatch" && <section className="box"><h2>Valor a verificar</h2><p className="my-2">A PaySuite indicou um valor abaixo do total. Confirma na conta PaySuite antes de aceitar.</p><ActionForm action={updatePayment} submit="Aceitar como paga" confirm="Confirmas que o valor certo foi recebido?"><input type="hidden" name="id" value={order.id} /><input type="hidden" name="payment" value="paid" /></ActionForm></section>}
    </div>
  );
}
