/* eslint-disable @next/next/no-img-element -- miniaturas já otimizadas, só vistas no painel */
import { ActionForm } from "@/components/site/form";
import { requireStaff } from "@/lib/store/auth";
import { allDocs } from "@/lib/store/content";
import { rows } from "@/lib/store/db";
import { day } from "@/lib/store/i18n";
import { updateReview } from "../../actions";

const NAMES: Record<string, string> = { pending: "Por verificar", approved: "Publicada", rejected: "Recusada" };

export default async function ReviewsPage() {
  await requireStaff("content");
  const [list, docs] = await Promise.all([rows("SELECT * FROM reviews ORDER BY status='pending' DESC, created_at DESC LIMIT 200"), allDocs()]);
  return (
    <><h1>Avaliações</h1><p className="quiet my-3">Só escreve quem comprou e recebeu a peça. Recusa apenas insultos, dados pessoais ou spam, nunca por a nota ser baixa.</p>
      {!list.length && <p className="box">Ainda não há avaliações.</p>}
      <div className="flex max-w-3xl flex-col gap-4">{list.map((r) => (
        <section key={String(r.id)} className="box"><h2>{docs.product.find((p) => p.id === r.product_id)?.name ?? String(r.product_id)}: {Number(r.rating)} em 5</h2><p className="quiet text-sm">{String(r.name)}, {day(String(r.created_at), "pt")} · {String(r.order_id)} · {NAMES[String(r.status)]}</p><p className="my-3 whitespace-pre-line">{String(r.body)}</p>
          <div className="mb-3 flex gap-2">{(JSON.parse(String(r.photos)) as string[]).map((src) => <a key={src} href={src} target="_blank"><img src={src} alt="Fotografia do cliente" className="size-28 object-cover" /></a>)}</div>
          <div className="flex gap-4">{["approved", "rejected"].filter((s) => s !== r.status).map((s) => <ActionForm key={s} action={updateReview} submit={s === "approved" ? "Publicar" : "Recusar"} ghost={s !== "approved"}><input type="hidden" name="id" value={String(r.id)} /><input type="hidden" name="status" value={s} /></ActionForm>)}</div>
        </section>
      ))}</div></>
  );
}
