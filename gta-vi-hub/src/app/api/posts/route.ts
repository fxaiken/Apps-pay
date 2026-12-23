import { z } from "zod";
import { currentUser, newId, requireUser } from "@/server/auth";
import { all, run } from "@/server/db";
import { dataset } from "@/server/dataset";
import { body, handler, HttpError, json, limit } from "@/server/http";
import { IMG_RE } from "@/server/uploads";

export const dynamic = "force-dynamic";
export const GET = handler(async (req) => {
  const sp = new URL(req.url).searchParams;
  const u = await currentUser();
  const kind = sp.get("kind") ?? "", entity = sp.get("entity") ?? "", before = Number(sp.get("before")) || Date.now() + 1;
  const top = sp.get("sort") === "top";
  const rows = all<Record<string, string | number | null>>(
    `SELECT p.id,p.author,p.kind,p.title,p.body,p.entity,p.region,p.state,p.created, p.user_id=? AS mine,
      CASE WHEN p.image_ok=1 OR p.user_id=? THEN p.image END AS image, p.image IS NOT NULL AND p.image_ok=0 AS imagePending,
      COALESCE((SELECT SUM(v) FROM votes WHERE post_id=p.id),0) AS score, COALESCE((SELECT v FROM votes WHERE post_id=p.id AND user_id=?),0) AS myVote,
      (SELECT COUNT(*) FROM comments WHERE post_id=p.id AND state!='removed') AS comments
     FROM posts p WHERE p.state NOT IN('removed','hidden') AND p.created<? AND (?='' OR p.kind=?) AND (?='' OR p.entity=?)
     ORDER BY ${top ? "score DESC, p.created DESC" : "p.created DESC"} LIMIT 30`,
    u?.id ?? "", u?.id ?? "", u?.id ?? "", before, kind, kind, entity, entity);
  return json({ posts: rows });
});
const schema = z.object({
  kind: z.enum(["discovery", "vehicle", "tip", "correction"]), title: z.string().trim().min(4).max(120), body: z.string().trim().min(10).max(3000),
  entity: z.string().max(80).optional(), region: z.string().max(40).optional(), image: z.string().regex(IMG_RE).optional(),
});
export const POST = handler(async (req) => {
  const u = await requireUser();
  limit(`post:${u.id}`, 10, 3600_000);
  const b = await body(req, schema);
  const { ix } = dataset();
  if ((b.entity && !ix.byId.has(b.entity)) || (b.region && !ix.region.has(b.region))) throw new HttpError(400, "invalid");
  const id = newId();
  run("INSERT INTO posts(id,user_id,author,kind,title,body,entity,region,image,created) VALUES(?,?,?,?,?,?,?,?,?,?)", id, u.id, u.name, b.kind, b.title, b.body, b.entity ?? null, b.region ?? null, b.image ?? null, Date.now());
  return json({ id });
});
