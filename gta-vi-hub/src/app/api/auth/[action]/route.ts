import { z } from "zod";
import { checkPassword, endSession, hasAdmin, hashPassword, newId, requireUser, safeEqual, sha, startSession } from "@/server/auth";
import { all, audit, one, run, tx } from "@/server/db";
import { body, handler, HttpError, ip, json, limit } from "@/server/http";

const email = z.email().max(200).transform((s) => s.toLowerCase());
const password = z.string().min(10).max(200);
const name = z.string().trim().min(2).max(30);

const actions: Record<string, (req: Request) => Promise<Response>> = {
  async register(req) {
    limit(`reg:${ip(req)}`, 5, 3600_000);
    const b = await body(req, z.object({ email, password, name }));
    if (one("SELECT 1 FROM users WHERE email=?", b.email)) throw new HttpError(409, "email_taken");
    const id = newId();
    try { run("INSERT INTO users(id,email,name,pass,created) VALUES(?,?,?,?,?)", id, b.email, b.name, await hashPassword(b.password), Date.now()); }
    catch { throw new HttpError(409, "email_taken"); }
    await startSession(id);
    return json({ ok: true });
  },
  async login(req) {
    const b = await body(req, z.object({ email, password: z.string().max(200) }));
    limit(`login:${ip(req)}`, 20, 15 * 60_000);
    limit(`login:${b.email}`, 10, 15 * 60_000);
    const u = one<{ id: string; pass: string; banned: number }>("SELECT id,pass,banned FROM users WHERE email=?", b.email);
    if (!(await checkPassword(b.password, u?.pass)) || !u || u.banned) throw new HttpError(401, "bad_login");
    await startSession(u.id);
    return json({ ok: true });
  },
  async logout() { await endSession(); return json({ ok: true }); },
  async password(req) {
    const u = await requireUser();
    limit(`pw:${u.id}`, 10, 15 * 60_000);
    const b = await body(req, z.object({ current: z.string().max(200), password }));
    if (!(await checkPassword(b.current, one<{ pass: string }>("SELECT pass FROM users WHERE id=?", u.id)?.pass))) throw new HttpError(401, "bad_login");
    run("UPDATE users SET pass=? WHERE id=?", await hashPassword(b.password), u.id);
    run("DELETE FROM sessions WHERE user_id=?", u.id);
    await startSession(u.id);
    return json({ ok: true });
  },
  async reset(req) {
    limit(`reset:${ip(req)}`, 10, 15 * 60_000);
    const b = await body(req, z.object({ token: z.string().min(20).max(100), password }));
    const r = one<{ user_id: string }>("SELECT user_id FROM resets WHERE hash=? AND expires>?", sha(b.token), Date.now());
    if (!r) throw new HttpError(400, "bad_token");
    const pass = await hashPassword(b.password);
    tx(() => { run("UPDATE users SET pass=? WHERE id=?", pass, r.user_id); run("DELETE FROM resets WHERE user_id=?", r.user_id); run("DELETE FROM sessions WHERE user_id=?", r.user_id); });
    await startSession(r.user_id);
    return json({ ok: true });
  },
  async delete(req) {
    const u = await requireUser();
    limit(`pw:${u.id}`, 10, 15 * 60_000);
    const b = await body(req, z.object({ password: z.string().max(200) }));
    if (!(await checkPassword(b.password, one<{ pass: string }>("SELECT pass FROM users WHERE id=?", u.id)?.pass))) throw new HttpError(401, "bad_login");
    if (u.role === "admin" && all("SELECT 1 FROM users WHERE role='admin'").length === 1) throw new HttpError(409, "last_admin");
    await endSession();
    tx(() => {
      run("UPDATE posts SET author='—' WHERE user_id=?", u.id); run("UPDATE comments SET author='—' WHERE user_id=?", u.id);
      run("DELETE FROM users WHERE id=?", u.id);
    });
    return json({ ok: true });
  },
  /** Primeira conta de administração: exige o token definido no servidor. */
  async setup(req) {
    limit(`setup:${ip(req)}`, 5, 3600_000);
    const u = await requireUser();
    const b = await body(req, z.object({ token: z.string().max(200) }));
    const want = process.env.ADMIN_SETUP_TOKEN;
    if (!want || want.length < 16 || hasAdmin() || !safeEqual(b.token, want)) throw new HttpError(403, "bad_token");
    run("UPDATE users SET role='admin' WHERE id=?", u.id);
    audit(u.id, "setup", "admin");
    return json({ ok: true });
  },
};
export const POST = handler(async (req, ctx: { params: Promise<{ action: string }> }) => {
  const { action } = await ctx.params;
  if (!Object.hasOwn(actions, action)) throw new HttpError(404, "not_found");
  return actions[action](req);
});
