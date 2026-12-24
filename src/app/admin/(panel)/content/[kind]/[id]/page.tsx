import Link from "next/link";
import { notFound } from "next/navigation";
import { Editor } from "@/components/admin/editor";
import { ActionForm } from "@/components/site/form";
import { requireStaff } from "@/lib/store/auth";
import { allDocs } from "@/lib/store/content";
import { pick } from "@/lib/store/i18n";
import { blank, isKind, SCHEMAS } from "@/lib/store/schema";
import type { Bi, Kind } from "@/lib/store/types";
import { removeContent } from "../../../../actions";

export default async function ContentEditor({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (!isKind(kind)) notFound();
  const schema = SCHEMAS[kind];
  await requireStaff(schema.perm);
  const docs = await allDocs();
  const fresh = id === "novo";
  const doc = (docs[kind] as unknown as Record<string, unknown>[]).find((d) => d.id === id);
  if (!fresh && !doc) notFound();
  const names = (k: Kind) => (docs[k] as unknown as Record<string, unknown>[]).filter((d) => !(k === kind && d.id === id)).map((d): [string, string] => {
    const n = d[SCHEMAS[k].name] as string | Bi;
    const collection = k === "episode" ? docs.collection.find((c) => c.id === d.collection)?.name : "";
    return [String(d.id), [collection, typeof n === "string" ? n : pick("pt", n)].filter(Boolean).join(": ") || String(d.id)];
  });
  return (
    <>
      {kind !== "settings" && <Link href={`/admin/content/${kind}`} className="link">{schema.title}</Link>}
      <h1 className="mt-1 mb-4">{fresh ? `Criar ${schema.one.toLowerCase()}` : schema.one}</h1>
      {schema.help && <p className="quiet mb-5 max-w-2xl">{schema.help}</p>}
      <Editor key={id} kind={kind} original={fresh ? "" : id} initial={doc ?? blank(schema.fields, { status: "draft" })} fields={schema.fields} idLabel={schema.idLabel} choices={{ product: names("product"), collection: names("collection"), episode: names("episode") }} preview={!fresh && schema.path ? `${schema.path}${kind === "settings" ? "" : id}` : undefined} />
      {!fresh && kind !== "settings" && <ActionForm action={removeContent} submit="Apagar" ghost confirm="Apagar de vez? Se só queres esconder, muda o estado."><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} /></ActionForm>}
    </>
  );
}
