"use client";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Flag, MessageCircle, Plus, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { shrink } from "@/lib/image";
import { search } from "@/lib/search";
import { useApp } from "@/components/app-context";
import { api, useErr } from "@/components/api";
import { Area, Button, Chip, cx, Empty, Input, Page, Row, Select, Sheet, Tag } from "@/components/ui";

interface Post { id: string; author: string; kind: string; title: string; body: string; entity: string | null; region: string | null; state: string; created: number; mine: number; image: string | null; imagePending: number; score: number; myVote: number; comments: number }
interface Comment { id: string; author: string; body: string; created: number; mine: number }
const KINDS = ["discovery", "vehicle", "tip", "correction"] as const;
function useKind() { const { L } = useApp(); return (k: string) => ({ discovery: L("Descoberta", "Discovery", "Descubrimiento"), vehicle: L("Local de veículo", "Vehicle location", "Lugar de vehículo"), tip: L("Dica", "Tip", "Consejo"), correction: L("Correção", "Correction", "Corrección") })[k] ?? k; }

function NewPost({ entity, correction, onClose, onDone }: { entity?: string; correction?: boolean; onClose: () => void; onDone: () => void }) {
  const { L, ix, toast } = useApp(); const err = useErr(); const kind = useKind();
  const [f, setF] = useState({ kind: correction ? "correction" : "discovery", title: "", body: "", region: "" }); const [ent, setEnt] = useState(entity ?? ""); const [q, setQ] = useState(""); const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false); const [e, setE] = useState("");
  const submit = async (x: React.FormEvent) => { x.preventDefault(); setBusy(true); setE(""); try { const image = file ? (await api<{ name: string }>("/api/upload", await shrink(file))).name : undefined; await api("/api/posts", { ...f, region: f.region || undefined, entity: ent || undefined, image }); toast(L("Publicado", "Posted", "Publicado")); onDone(); } catch (er) { setE(err(er)); setBusy(false); } };
  return <Sheet title={L("Nova publicação", "New post", "Nueva publicación")} onClose={onClose} wide><form className="space-y-4" onSubmit={(x) => void submit(x)}>
    <Row>{KINDS.map((k) => <Chip key={k} on={f.kind === k} onClick={() => setF({ ...f, kind: k })}>{kind(k)}</Chip>)}</Row>
    <Input label={L("Título", "Title", "Título")} required minLength={4} maxLength={120} value={f.title} onChange={(x) => setF({ ...f, title: x.target.value })} />
    <Area label={L("O que viste, onde e em que capítulo", "What you saw, where and in which chapter", "Qué viste, dónde y en qué capítulo")} required minLength={10} maxLength={3000} value={f.body} onChange={(x) => setF({ ...f, body: x.target.value })} />
    {ent ? <p className="flex items-center justify-between rounded-2xl bg-s2 px-4 py-2">{ix?.byId.get(ent)?.name}<Button small v="ghost" onClick={() => setEnt("")}>{L("Tirar", "Remove", "Quitar")}</Button></p> : <div><Input label={L("Ligar a uma ficha, opcional", "Link to a record, optional", "Enlazar a una ficha, opcional")} type="search" value={q} onChange={(x) => setQ(x.target.value)} />{q && ix && <ul>{search(ix, q, { limit: 5 }).map(({ e: h }) => <li key={h.id}><button type="button" className="min-h-11 w-full rounded-xl px-3 text-left hover:bg-s2" onClick={() => setEnt(h.id)}>{h.name}</button></li>)}</ul>}</div>}
    <Select label={L("Bairro", "Neighborhood", "Barrio")} value={f.region} onChange={(x) => setF({ ...f, region: x.target.value })} options={[["", "—"], ...[...(ix?.data.regions ?? [])].sort((a, b) => a.name.localeCompare(b.name)).map((r) => [r.id, r.name] as [string, string])]} />
    <div><label className="mb-1 block text-sm text-dim" htmlFor="ph">{L("Foto do jogo, opcional. Fica visível depois de aprovada.", "Game photo, optional. Visible after approval.", "Foto del juego, opcional. Visible tras aprobarla.")}</label><input id="ph" type="file" accept="image/*" onChange={(x) => setFile(x.target.files?.[0] ?? null)} className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-s3 file:px-4 file:font-semibold file:text-white" /></div>
    {e && <p role="alert" className="text-red-300">{e}</p>}<Button v="primary" type="submit" disabled={busy}>{L("Publicar", "Post", "Publicar")}</Button></form></Sheet>;
}
function PostCard({ x, reload }: { x: Post; reload: () => void }) {
  const { L, ix, lang, open, toast, status } = useApp(); const err = useErr(); const kind = useKind();
  const [v, setV] = useState({ my: x.myVote, score: x.score }); const [cs, setCs] = useState<Comment[] | null>(null); const [t, setT] = useState(""); const [rep, setRep] = useState<string | null>(null); const [why, setWhy] = useState("");
  const go = async (d: unknown, ok?: string) => { try { await api(`/api/posts/${x.id}`, d); if (ok) toast(ok); return true; } catch (e) { toast(err(e)); return false; } };
  const vote = async (n: 1 | -1) => { const my = v.my === n ? 0 : n; if (await go({ do: "vote", v: my })) setV({ my, score: v.score - v.my + my }); };
  const load = async () => { try { setCs((await api<{ comments: Comment[] }>(`/api/posts/${x.id}`)).comments); } catch (e) { toast(err(e)); } };
  const e = x.entity ? ix?.byId.get(x.entity) : undefined;
  return <article className="rounded-2xl bg-s1 p-4">
    <div className="flex flex-wrap items-center gap-1.5"><Tag>{kind(x.kind)}</Tag>{x.state === "verified" ? <Tag tone="green">{L("Verificado pela moderação", "Verified by moderation", "Verificado por moderación")}</Tag> : <Tag tone="violet">{L("Reportado pela comunidade", "Community reported", "Reportado por la comunidad")}</Tag>}{x.region && <span className="text-sm text-dim">{ix?.region.get(x.region)?.name}</span>}</div>
    <h2 className="mt-2 text-lg font-semibold">{x.title}</h2><p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-white/85">{x.body}</p>
    {x.image && <img src={`/api/upload/${x.image}`} alt={x.title} loading="lazy" className="mt-3 max-h-96 rounded-2xl" />}{!!x.imagePending && <p className="mt-2 text-sm text-dim">{L("Foto à espera de aprovação", "Photo awaiting approval", "Foto pendiente de aprobación")}</p>}
    {e && <button type="button" className="mt-2 min-h-9 font-medium text-pinkish" onClick={() => open(e.id)}>{e.name}</button>}
    <p className="mt-1 text-sm text-dim">{x.author} · {new Date(x.created).toLocaleDateString(lang)}</p>
    <div className="mt-2 flex items-center gap-1"><button type="button" aria-label={L("Útil", "Useful", "Útil")} aria-pressed={v.my === 1} onClick={() => void vote(1)} className={cx("grid size-11 place-items-center rounded-full hover:bg-s3", v.my === 1 && "text-pinkish")}><ThumbsUp size={18} /></button><span className="min-w-5 text-center font-semibold tabular-nums">{v.score}</span><button type="button" aria-label={L("Pouco útil", "Not useful", "Poco útil")} aria-pressed={v.my === -1} onClick={() => void vote(-1)} className={cx("grid size-11 place-items-center rounded-full hover:bg-s3", v.my === -1 && "text-pinkish")}><ThumbsDown size={18} /></button>
      <button type="button" aria-expanded={!!cs} onClick={() => (cs ? setCs(null) : void load())} className="flex min-h-11 items-center gap-2 rounded-full px-3 hover:bg-s3"><MessageCircle size={18} />{cs?.length ?? x.comments}<span className="sr-only">{L("comentários", "comments", "comentarios")}</span></button>
      <span className="ml-auto" />{x.mine ? <button type="button" aria-label={L("Apagar publicação", "Delete post", "Eliminar publicación")} onClick={() => void go({ do: "delete" }).then((k) => k && reload())} className="grid size-11 place-items-center rounded-full text-dim hover:bg-s3"><Trash2 size={17} /></button> : <button type="button" aria-label={L("Denunciar informação falsa", "Report false information", "Denunciar información falsa")} onClick={() => setRep("")} className="grid size-11 place-items-center rounded-full text-dim hover:bg-s3"><Flag size={17} /></button>}</div>
    {cs && <div className="mt-2 border-t border-white/8 pt-2">{cs.map((c) => <div key={c.id} className="flex items-start gap-2 py-2"><p className="min-w-0 flex-1 break-words"><span className="font-semibold">{c.author}</span> {c.body}</p>{c.mine ? <button type="button" aria-label={L("Apagar comentário", "Delete comment", "Eliminar comentario")} className="p-2 text-dim" onClick={() => void go({ do: "delete", comment: c.id }).then(load)}><Trash2 size={15} /></button> : <button type="button" aria-label={L("Denunciar comentário", "Report comment", "Denunciar comentario")} className="p-2 text-dim" onClick={() => setRep(c.id)}><Flag size={15} /></button>}</div>)}
      {status.user && <form className="mt-1 flex items-end gap-2" onSubmit={(ev) => { ev.preventDefault(); void go({ do: "comment", body: t }).then((k) => { if (k) { setT(""); void load(); } }); }}><Input className="flex-1" label={L("Comentar", "Comment", "Comentar")} minLength={2} maxLength={1000} required value={t} onChange={(ev) => setT(ev.target.value)} /><Button type="submit">{L("Enviar", "Send", "Enviar")}</Button></form>}</div>}
    {rep !== null && <Sheet title={L("Denunciar", "Report", "Denunciar")} onClose={() => setRep(null)}><form className="space-y-4" onSubmit={(ev) => { ev.preventDefault(); void go({ do: "report", reason: why, ...(rep ? { comment: rep } : {}) }, L("Denúncia enviada à moderação", "Report sent to moderators", "Denuncia enviada a moderación")).then(() => { setRep(null); setWhy(""); }); }}><Input label={L("Motivo", "Reason", "Motivo")} required minLength={3} maxLength={300} value={why} onChange={(ev) => setWhy(ev.target.value)} /><Button v="danger" type="submit">{L("Enviar denúncia", "Send report", "Enviar denuncia")}</Button></form></Sheet>}
  </article>;
}
function Feed() {
  const { L, ix, status } = useApp(); const err = useErr(); const kind = useKind(); const sp = useSearchParams(); const entity = sp.get("entity") ?? "";
  const [posts, setPosts] = useState<Post[] | null>(null); const [k, setK] = useState(""); const [sort, setSort] = useState("new"); const [e, setE] = useState(""); const [more, setMore] = useState(false); const [write, setWrite] = useState(false); const [dismissed, setDismissed] = useState(false);
  const correction = sp.get("new") === "correction"; const showNew = !!status.user && (write || (correction && !dismissed));
  const filter = correction ? "" : entity;
  const load = useCallback(async (before?: number) => { try { const r = await api<{ posts: Post[] }>(`/api/posts?kind=${k}&sort=${sort}&entity=${filter}${before ? `&before=${before}` : ""}`); setPosts((o) => (before && o ? [...o, ...r.posts] : r.posts)); setMore(r.posts.length === 30 && sort === "new"); setE(""); } catch (x) { setE(err(x)); } }, [k, sort, filter]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);
  return (
    <Page title={L("Comunidade", "Community", "Comunidad")} sub={L("O que os jogadores partilham só passa a confirmado depois de verificado.", "What players share only becomes confirmed after verification.", "Lo que comparten los jugadores solo se confirma tras verificarlo.")} action={status.user ? <Button v="primary" onClick={() => setWrite(true)}><Plus size={18} />{L("Publicar", "Post", "Publicar")}</Button> : <Link href="/login" className="inline-flex min-h-11 items-center rounded-full bg-sun px-5 font-semibold text-black">{L("Entrar para publicar", "Sign in to post", "Entrar para publicar")}</Link>}>
      <Row><Chip on={!k} onClick={() => setK("")}>{L("Tudo", "All", "Todo")}</Chip>{KINDS.map((x) => <Chip key={x} on={k === x} onClick={() => setK(x)}>{kind(x)}</Chip>)}<Chip on={sort === "top"} onClick={() => setSort(sort === "top" ? "new" : "top")}>{L("Mais úteis", "Most useful", "Más útiles")}</Chip></Row>
      {filter && <p className="mt-4">{L("Sobre", "About", "Sobre")} <strong>{ix?.byId.get(filter)?.name}</strong> · <Link href="/community" className="text-pinkish">{L("Ver tudo", "See all", "Ver todo")}</Link></p>}
      {e && <p role="alert" className="mt-4 text-red-300">{e}</p>}
      <div className="mt-4 grid items-start gap-3 lg:grid-cols-2">{posts?.map((x) => <PostCard key={x.id} x={x} reload={() => void load()} />)}</div>
      {posts?.length === 0 && <Empty>{L("Ainda não há publicações aqui. A primeira pode ser tua.", "No posts here yet. Yours can be the first.", "Aún no hay publicaciones. La primera puede ser tuya.")}</Empty>}
      {more && posts && <div className="mt-4 text-center"><Button onClick={() => void load(posts.at(-1)!.created)}>{L("Mostrar mais", "Show more", "Mostrar más")}</Button></div>}
      {showNew && <NewPost entity={entity || undefined} correction={correction} onClose={() => { setWrite(false); setDismissed(true); }} onDone={() => { setWrite(false); setDismissed(true); void load(); }} />}
    </Page>
  );
}
export default function CommunityPage() { return <Suspense><Feed /></Suspense>; }
