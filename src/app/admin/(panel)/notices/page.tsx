import { ActionForm, Field } from "@/components/site/form";
import { requireStaff } from "@/lib/store/auth";
import { allDocs } from "@/lib/store/content";
import { rows } from "@/lib/store/db";
import { pick } from "@/lib/store/i18n";
import { mailReady } from "@/lib/store/mail";
import { sendNotice } from "../../actions";

export default async function NoticesPage() {
  await requireStaff("marketing");
  const [list, docs] = await Promise.all([rows("SELECT topic, COUNT(*) n, SUM(sent_at IS NULL) fresh FROM subscribers GROUP BY topic ORDER BY n DESC"), allDocs()]);
  const name = (topic: string) => {
    const [kind, id] = topic.split(":");
    if (kind === "episode") return `Lista de espera: ${pick("pt", docs.episode.find((e) => e.id === id)?.title) || id}`;
    if (kind === "product") return `Avisem-me: ${docs.product.find((p) => p.id === id)?.name ?? id}`;
    return { newsletter: "Newsletter", members: "Membros que pediram avisos", blackout: "Acesso antecipado (blackout)" }[kind] ?? topic;
  };
  return (
    <div className="max-w-3xl"><h1>Avisos e newsletter</h1><p className="quiet my-3">Todas estas pessoas pediram para receber. As listas de espera recebem um só aviso; a newsletter e os emails levam sempre o link para sair. O aviso de abertura de um episódio com data é enviado sozinho pela tarefa automática.</p>
      <section className="box mb-5"><h2>Inscritos</h2>{list.length ? <table><thead><tr><th>Lista</th><th>Pessoas</th><th>Ainda sem aviso</th></tr></thead><tbody>{list.map((l) => <tr key={String(l.topic)}><td>{name(String(l.topic))}</td><td>{Number(l.n)}</td><td>{Number(l.fresh)}</td></tr>)}</tbody></table> : <p className="mt-2">Ainda ninguém se inscreveu.</p>}</section>
      <section className="box"><h2 className="mb-3">Enviar aviso</h2>
        {!mailReady() ? <p>Para enviar, liga o serviço de email: BREVO_API_KEY (ou RESEND_API_KEY) e MAIL_FROM.</p> : !list.length ? <p>Quando houver inscritos, envias daqui.</p> : (
          <ActionForm action={sendNotice} submit="Enviar" confirm="Enviar agora a toda a lista?">
            <label><span className="text-sm">Lista</span><select name="topic" className="field">{list.map((l) => <option key={String(l.topic)} value={String(l.topic)}>{name(String(l.topic))}</option>)}</select></label>
            <div className="grid gap-4 md:grid-cols-2"><Field label="Assunto em português" name="subjectPt" required /><Field label="Assunto em inglês" name="subjectEn" /></div>
            <div className="grid gap-4 md:grid-cols-2"><label><span className="text-sm">Texto em português</span><textarea name="textPt" rows={6} required className="field" /></label><label><span className="text-sm">Texto em inglês</span><textarea name="textEn" rows={6} className="field" /></label></div>
            <Field label="O botão abre (link interno)" name="path" defaultValue="/episodes" required />
          </ActionForm>
        )}
      </section></div>
  );
}
