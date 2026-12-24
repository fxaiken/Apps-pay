import { getUser } from "@/lib/store/auth";
import { rows, run } from "@/lib/store/db";
import { getStore, sameOrigin } from "@/lib/store/request";

const list = async (userId: string) => (await rows("SELECT product_id FROM favorites WHERE user_id=? ORDER BY created_at DESC", [userId])).map((r) => String(r.product_id));

/** Junta os favoritos do navegador aos da conta e devolve a lista completa. */
export async function POST(request: Request) {
  if (!(await sameOrigin())) return Response.json({ error: "FORBIDDEN" }, { status: 403 });
  const user = await getUser();
  if (!user) return Response.json({ ids: null });
  const input = (await request.json().catch(() => null)) as { add?: unknown; remove?: unknown } | null;
  const known = new Set((await getStore()).products.map((p) => p.id));
  const ids = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string").slice(0, 100) : []);
  for (const id of ids(input?.add)) if (known.has(id)) await run("INSERT OR IGNORE INTO favorites VALUES(?,?,?)", [user.id, id, new Date().toISOString()]);
  for (const id of ids(input?.remove)) await run("DELETE FROM favorites WHERE user_id=? AND product_id=?", [user.id, id]);
  return Response.json({ ids: await list(user.id) });
}
