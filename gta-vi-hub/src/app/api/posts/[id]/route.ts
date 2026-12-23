import { z } from "zod";
import { currentUser, newId, requireUser } from "@/server/auth";
import { all, one, run } from "@/server/db";
import { body, handler, HttpError, json, limit } from "@/server/http";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const must = (id: string) => { const p = one<{ user_id: string | null }>("SELECT user_id FROM posts WHERE id=? AND state NOT IN('removed','hidden')", id); if (!p) throw new HttpError(404, "not_found"); return p; };

export const GET = handler(async (_r, ctx: Ctx) => {
  const { id } = await ctx.params; must(id);
  const u = await currentUser();
  return json({ comments: all("SELECT id,author,body,created,user_id=? AS mine FROM comments WHERE post_id=? AND state='open' ORDER BY created LIMIT 200", u?.id ?? "", id) });
});
const schema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("vote"), v: z.union([z.literal(-1), z.literal(0), z.literal(1)]) }),
  z.object({ do: z.literal("comment"), body: z.string().trim().min(2).max(1000) }),
  z.object({ do: z.literal("report"), reason: z.string().trim().min(3).max(300), comment: z.string().max(40).optional() }),
  z.object({ do: z.literal("delete"), comment: z.string().max(40).optional() }),
]);
export const POST = handler(async (req, ctx: Ctx) => {
  const { id } = await ctx.params;
  const u = await requireUser();
  limit(`react:${u.id}`, 60, 60_000);
  const b = await body(req, schema);
  const post = must(id);
  if (b.do === "vote") {
    if (post.user_id === u.id) throw new HttpError(403, "own_post");
    if (b.v === 0) run("DELETE FROM votes WHERE post_id=? AND user_id=?", id, u.id);
    else run("INSERT INTO votes VALUES(?,?,?) ON CONFLICT(post_id,user_id) DO UPDATE SET v=excluded.v", id, u.id, b.v);
  } else if (b.do === "comment") {
    limit(`comment:${u.id}`, 30, 3600_000);
    run("INSERT INTO comments(id,post_id,user_id,author,body,created) VALUES(?,?,?,?,?,?)", newId(), id, u.id, u.name, b.body, Date.now());
  } else if (b.do === "report") {
    const target = b.comment ? "comment" : "post", tid = b.comment ?? id;
    if (b.comment && !one("SELECT 1 FROM comments WHERE id=? AND post_id=?", b.comment, id)) throw new HttpError(404, "not_found");
    run("INSERT INTO reports(id,target,target_id,user_id,reason,created) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING", newId(), target, tid, u.id, b.reason, Date.now());
    // Três denúncias de pessoas diferentes escondem o conteúdo até um moderador decidir.
    const n = one<{ n: number }>("SELECT COUNT(*) n FROM reports WHERE target=? AND target_id=? AND state='open'", target, tid)!.n;
    if (n >= 3) run(`UPDATE ${target}s SET state='hidden' WHERE id=? AND state!='verified'`, tid);
  } else if (b.comment) run("DELETE FROM comments WHERE id=? AND post_id=? AND user_id=?", b.comment, id, u.id);
  else { if (post.user_id !== u.id) throw new HttpError(403, "forbidden"); run("DELETE FROM posts WHERE id=?", id); }
  return json({ ok: true });
});
