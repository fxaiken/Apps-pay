import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/store/auth";
import { allDocs } from "@/lib/store/content";
import { day, money, pick } from "@/lib/store/i18n";
import { isKind, SCHEMAS } from "@/lib/store/schema";
import type { Bi } from "@/lib/store/types";
import { moveContent } from "../../../actions";

export default async function ContentList({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!isKind(kind) || kind === "settings") notFound();
  const schema = SCHEMAS[kind];
  await requireStaff(schema.perm);
  const docs = (await allDocs())[kind] as unknown as Record<string, unknown>[];
  const status = schema.fields.find((f) => f.key === "status");
  const label = (doc: Record<string, unknown>) => {
    if (status?.type === "select") return status.options.find(([v]) => v === doc.status)?.[1] ?? "";
    return doc.active === true ? "Ativo" : doc.active === false ? "Inativo" : "";
  };
  const detail = (doc: Record<string, unknown>) => {
    if (kind === "product") return doc.price === null ? "Sem preço" : money(Number(doc.price));
    if (kind === "zone") return money(Number(doc.fee));
    if (kind === "episode") return doc.date ? day(String(doc.date), "pt", true) : "Sem data";
    if (kind === "promo") return doc.type === "percent" ? `${doc.value}%` : doc.type === "fixed" ? money(Number(doc.value)) : "Portes grátis";
    return "";
  };
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1>{schema.title}</h1><Link href={`/admin/content/${kind}/novo`} className="btn">Criar {schema.one.toLowerCase()}</Link></div>
      {schema.help && <p className="quiet mb-5 max-w-2xl">{schema.help}</p>}
      {docs.length === 0 ? <p className="box">Ainda não há nada aqui.</p> : (
        <div className="box scroll"><table>
          <thead><tr><th>Nome</th><th>Estado</th><th></th><th>Ordem</th></tr></thead>
          <tbody>{docs.map((d, i) => {
            const name = d[schema.name] as string | Bi;
            return (
              <tr key={String(d.id)}><td><Link href={`/admin/content/${kind}/${d.id}`} className="link font-semibold">{(typeof name === "string" ? name : pick("pt", name)) || String(d.id)}</Link><br /><span className="quiet text-sm">{String(d.id)}</span></td><td>{label(d)}</td><td>{detail(d)}</td>
                <td><form action={moveContent} className="flex gap-3"><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={String(d.id)} />{i > 0 && <button name="step" value="-1" className="link">Subir</button>}{i < docs.length - 1 && <button name="step" value="1" className="link">Descer</button>}</form></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </>
  );
}
