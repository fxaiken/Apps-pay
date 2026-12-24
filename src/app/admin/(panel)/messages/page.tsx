import { ActionForm } from "@/components/site/form";
import { requireStaff } from "@/lib/store/auth";
import { rows } from "@/lib/store/db";
import { day } from "@/lib/store/i18n";
import { mailReady } from "@/lib/store/mail";
import { answerMessage } from "../../actions";

export default async function MessagesPage() {
  await requireStaff("customers");
  const list = await rows("SELECT * FROM messages ORDER BY status='open' DESC, created_at DESC LIMIT 200");
  return (
    <><h1 className="mb-4">Mensagens</h1>
      {!list.length && <p className="box">Ainda não há mensagens.</p>}
      <div className="flex max-w-3xl flex-col gap-4">{list.map((m) => (
        <section key={String(m.id)} className="box"><h2>{String(m.name || m.email)}</h2><p className="quiet text-sm"><a href={`mailto:${m.email}`} className="link">{String(m.email)}</a> · {day(String(m.created_at), "pt", true)}{m.order_id ? ` · ${m.order_id}` : ""} · {m.status === "open" ? "Por responder" : "Fechada"}</p><p className="my-3 whitespace-pre-line">{String(m.body)}</p>
          {m.status === "open" && <ActionForm action={answerMessage} submit={mailReady() ? "Enviar e fechar" : "Já respondi, fechar"}><input type="hidden" name="id" value={String(m.id)} />{mailReady() ? <label><span className="text-sm">Resposta (vazio = só fechar)</span><textarea name="body" rows={4} className="field" /></label> : <p>O serviço de email não está ligado. Responde pelo teu email.</p>}</ActionForm>}
        </section>
      ))}</div></>
  );
}
