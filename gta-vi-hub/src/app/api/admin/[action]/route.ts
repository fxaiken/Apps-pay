import { randomBytes } from "node:crypto";
import { z } from "zod";
import seed from "@/data/seed.json";
import { requireStaff, sha } from "@/server/auth";
import { all, audit, one, run } from "@/server/db";
import { httpsUrl, invalidate, overrideSchema } from "@/server/dataset";
import { body, handler, HttpError, json } from "@/server/http";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ action: string }> };

export const GET = handler(async (req, ctx: Ctx) => {
  const { action } = await ctx.params;
  const u = await requireStaff();
  if (action === "queue") return json({
    posts: all("SELECT p.*, (SELECT COUNT(*) FROM reports r WHERE r.target='post' AND r.target_id=p.id AND r.state='open') reports FROM posts p WHERE p.state IN('open','hidden') ORDER BY reports DESC, p.created DESC LIMIT 100"),
    reports: all("SELECT r.id,r.target,r.target_id,r.reason,r.created,COALESCE(p.title,c.body) text FROM reports r LEFT JOIN posts p ON r.target='post' AND p.id=r.target_id LEFT JOIN comments c ON r.target='comment' AND c.id=r.target_id WHERE r.state='open' ORDER BY r.created DESC LIMIT 100"),
  });
  if (action === "meta") return json({
    overrides: all<{ id: string; updated: number; json: string }>("SELECT id,updated,json FROM overrides ORDER BY updated DESC").map((o) => ({ id: o.id, updated: o.updated, hidden: !!(JSON.parse(o.json) as { hidden?: boolean }).hidden, name: (JSON.parse(o.json) as { name: string }).name })),
    audit: all("SELECT a.t,a.action,a.detail,u.name FROM audit a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.t DESC LIMIT 60"),
    role: u.role,
  });
  if (action === "users") {
    await requireStaff("admin");
    const q = `%${(new URL(req.url).searchParams.get("q") ?? "").replace(/[%_]/g, "")}%`;
    return json({ users: all("SELECT id,email,name,role,banned,created FROM users WHERE email LIKE ? OR name LIKE ? ORDER BY created DESC LIMIT 50", q, q) });
  }
  throw new HttpError(404, "not_found");
});

const actions: Record<string, (req: Request, by: string) => Promise<Response>> = {
  async entity(req, by) {
    const e = await body(req, overrideSchema);
    run("INSERT INTO overrides VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET json=excluded.json,updated=excluded.updated,by_user=excluded.by_user", e.id, JSON.stringify(e), Date.now(), by);
    audit(by, e.hidden ? "hide" : "save", e.id); invalidate();
    return json({ ok: true });
  },
  async revert(req, by) {
    const { id } = await body(req, z.object({ id: z.string().max(80) }));
    run("DELETE FROM overrides WHERE id=?", id); audit(by, "revert", id); invalidate();
    return json({ ok: true, seed: seed.entities.some((e) => e.id === id) });
  },
  async moderate(req, by) {
    const b = await body(req, z.object({ target: z.enum(["post", "comment"]), id: z.string().max(40), state: z.enum(["open", "verified", "removed"]).optional(), imageOk: z.boolean().optional() }));
    if (b.state && !(b.target === "comment" && b.state === "verified")) run(`UPDATE ${b.target}s SET state=? WHERE id=?`, b.state, b.id);
    if (b.target === "post" && b.imageOk !== undefined) run(b.imageOk ? "UPDATE posts SET image_ok=1 WHERE id=?" : "UPDATE posts SET image=NULL,image_ok=0 WHERE id=?", b.id);
    if (b.state) run("UPDATE reports SET state='closed' WHERE target=? AND target_id=?", b.target, b.id);
    audit(by, "moderate", `${b.target} ${b.id} ${b.state ?? ""} ${b.imageOk ?? ""}`);
    return json({ ok: true });
  },
  async user(req, by) {
    await requireStaff("admin");
    const b = await body(req, z.object({ id: z.string().max(40), role: z.enum(["user", "mod", "admin"]).optional(), banned: z.boolean().optional(), reset: z.boolean().optional() }));
    if (b.id === by && (b.role || b.banned)) throw new HttpError(409, "self");
    if (!one("SELECT 1 FROM users WHERE id=?", b.id)) throw new HttpError(404, "not_found");
    if (b.role) run("UPDATE users SET role=? WHERE id=?", b.role, b.id);
    if (b.banned !== undefined) { run("UPDATE users SET banned=? WHERE id=?", b.banned ? 1 : 0, b.id); if (b.banned) run("DELETE FROM sessions WHERE user_id=?", b.id); }
    let token: string | undefined;
    if (b.reset) { token = randomBytes(32).toString("base64url"); run("DELETE FROM resets WHERE user_id=?", b.id); run("INSERT INTO resets VALUES(?,?,?)", sha(token), b.id, Date.now() + 24 * 3600_000); }
    audit(by, "user", `${b.id} ${b.role ?? ""} ${b.banned ?? ""} ${b.reset ? "reset" : ""}`);
    return json({ ok: true, token });
  },
  async settings(req, by) {
    await requireStaff("admin");
    const b = await body(req, z.object({ gameVersion: z.string().max(40).optional(), mapImage: z.object({ url: z.union([httpsUrl, z.string().regex(/^\/api\/upload\/[a-f0-9]{32}\.(png|jpg|webp)$/)]), credit: z.string().trim().min(5).max(300) }).nullable().optional() }));
    if (b.gameVersion) run("INSERT INTO settings VALUES('gameVersion',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", b.gameVersion);
    if (b.mapImage) run("INSERT INTO settings VALUES('mapImage',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", JSON.stringify(b.mapImage));
    if (b.mapImage === null) run("DELETE FROM settings WHERE k='mapImage'");
    audit(by, "settings", JSON.stringify(b)); invalidate();
    return json({ ok: true });
  },
};
export const POST = handler(async (req, ctx: Ctx) => {
  const { action } = await ctx.params;
  const u = await requireStaff();
  if (!Object.hasOwn(actions, action)) throw new HttpError(404, "not_found");
  return actions[action](req, u.id);
});
