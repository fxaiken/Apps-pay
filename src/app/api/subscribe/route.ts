import { newId } from "@/lib/store/auth";
import { allow, getDb, run } from "@/lib/store/db";
import { EMAIL } from "@/lib/store/order";
import { clientIp, getStore, sameOrigin } from "@/lib/store/request";

export async function POST(request: Request) {
  if (!(await sameOrigin())) return Response.json({ error: "FORBIDDEN" }, { status: 403 });
  const input = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const email = typeof input?.email === "string" ? input.email.trim().toLowerCase().slice(0, 200) : "";
  const topic = typeof input?.topic === "string" ? input.topic : "";
  if (!EMAIL.test(email) || input?.consent !== true) return Response.json({ error: "INVALID" }, { status: 422 });
  const [kind, id] = topic.split(":");
  const store = await getStore();
  const known =
    topic === "newsletter" || topic === "blackout" || (kind === "episode" && store.episodes.some((e) => e.id === id)) || (kind === "product" && store.products.some((p) => p.id === id));
  if (!known) return Response.json({ error: "INVALID" }, { status: 422 });
  if (!(await getDb())) return Response.json({ error: "UNAVAILABLE" }, { status: 503 });
  if (!(await allow(`sub:${await clientIp()}`, 20, 3600))) return Response.json({ error: "TOO_MANY" }, { status: 429 });
  await run("INSERT INTO subscribers VALUES(?,?,?,?,?,NULL) ON CONFLICT(email,topic) DO UPDATE SET lang=excluded.lang", [
    email, topic, input.lang === "en" ? "en" : "pt", newId(24), new Date().toISOString(),
  ]);
  return Response.json({ ok: true });
}
