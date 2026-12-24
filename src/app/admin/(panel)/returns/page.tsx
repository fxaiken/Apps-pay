import Link from "next/link";
import { ActionForm } from "@/components/site/form";
import { requireStaff } from "@/lib/store/auth";
import { rows } from "@/lib/store/db";
import { day } from "@/lib/store/i18n";
import { updateReturn } from "../../actions";

const STATES = [["requested", "Pedida"], ["approved", "Aceite"], ["rejected", "Recusada"], ["completed", "Concluída"]];

export default async function ReturnsPage() {
  await requireStaff("orders");
  const list = await rows("SELECT * FROM returns ORDER BY status='requested' DESC, created_at DESC LIMIT 200");
  return (
    <><h1 className="mb-4">Devoluções</h1>
      {!list.length && <p className="box">Ainda não há pedidos de devolução.</p>}
      <div className="flex max-w-3xl flex-col gap-4">{list.map((r) => (
        <section key={String(r.id)} className="box"><h2><Link href={`/admin/orders/${r.order_id}`} className="link">{String(r.order_id)}</Link></h2><p className="quiet text-sm">{day(String(r.created_at), "pt", true)} · {(JSON.parse(String(r.items)) as string[]).join(", ")}</p><p className="my-3 whitespace-pre-line">{String(r.reason)}</p>
          <ActionForm action={updateReturn} submit="Guardar"><input type="hidden" name="id" value={String(r.id)} /><label><span className="text-sm">Estado</span><select key={String(r.status)} name="status" defaultValue={String(r.status)} className="field max-w-xs">{STATES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label><label><span className="text-sm">Resposta que o cliente vê na conta</span><textarea name="note" defaultValue={String(r.note ?? "")} rows={2} className="field" /></label></ActionForm>
        </section>
      ))}</div></>
  );
}
