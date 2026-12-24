import { getDb, one, run } from "@/lib/store/db";
import { EMAIL } from "@/lib/store/order";
import { makeQuote, parseLines } from "@/lib/store/quote";
import { getStore, sameOrigin } from "@/lib/store/request";

const ID = /^[0-9a-f-]{36}$/;

/** Guarda o saco para medir abandono. O email só é guardado se a pessoa pediu o lembrete. */
export async function POST(request: Request) {
  if (!(await sameOrigin())) return Response.json({ error: "FORBIDDEN" }, { status: 403 });
  const input = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof input?.id === "string" ? input.id : "";
  if (!input || !ID.test(id)) return Response.json({ error: "INVALID" }, { status: 400 });
  if (!(await getDb())) return Response.json({ ok: false });
  const items = parseLines(input.items);
  const lang = input.lang === "en" ? "en" : "pt";
  const { total } = makeQuote(await getStore(), items, lang);
  const email = input.consent === true && typeof input.email === "string" && EMAIL.test(input.email) ? input.email.trim().toLowerCase().slice(0, 200) : null;
  await run(
    `INSERT INTO carts VALUES(?,?,?,?,?,NULL,NULL,?) ON CONFLICT(id) DO UPDATE SET
       items=excluded.items, total=excluded.total, lang=excluded.lang, updated_at=excluded.updated_at, order_id=NULL,
       email=CASE WHEN ? THEN NULL ELSE COALESCE(excluded.email,email) END`,
    [id, email, lang, JSON.stringify(items), total, new Date().toISOString(), input.consent === false ? 1 : 0],
  );
  return Response.json({ ok: true });
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!ID.test(id) || !(await getDb())) return Response.json({ items: [] });
  const row = await one("SELECT items FROM carts WHERE id=?", [id]);
  return Response.json({ items: row ? JSON.parse(String(row.items)) : [] });
}
