import { z } from "zod";
import { requireUser } from "@/server/auth";
import { one, run, tx } from "@/server/db";
import { body, handler, HttpError, json, limit } from "@/server/http";
import { isKV, mergeKV, type KV } from "@/lib/store";

const MAX = 1024 * 1024;
/** Recebe alterações, funde por chave e devolve o estado completo. */
export const POST = handler(async (req) => {
  const u = await requireUser();
  limit(`sync:${u.id}`, 60, 60_000);
  const { kv } = await body(req, z.object({ kv: z.custom<KV>(isKV) }), MAX);
  const cap = Date.now() + 60_000;
  const incoming = Object.fromEntries(Object.entries(kv).map(([k, [v, t]]) => [k, [v, Math.min(t, cap)]])) as KV;
  const merged = tx(() => {
    const cur = one<{ kv: string }>("SELECT kv FROM profiles WHERE user_id=?", u.id);
    const m = mergeKV(cur ? (JSON.parse(cur.kv) as KV) : {}, incoming);
    const s = JSON.stringify(m);
    if (s.length > MAX || !isKV(m)) throw new HttpError(413, "too_large");
    run("INSERT INTO profiles VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET kv=excluded.kv, updated=excluded.updated", u.id, s, Date.now());
    return m;
  });
  return json({ kv: merged });
});
