import { newId, sha } from "@/lib/store/auth";
import { allow, getDb, one, run } from "@/lib/store/db";
import { clientIp, sameOrigin } from "@/lib/store/request";

const TYPES = new Set(["view", "bag", "checkout"]);
const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit/i;

/**
 * Contagem de visitas sem cookies nem identificadores permanentes: o visitante é um hash
 * com um segredo que muda todos os dias, por isso não é possível segui-lo de um dia para o outro.
 */
export async function POST(request: Request) {
  const done = () => new Response(null, { status: 204 });
  const ua = request.headers.get("user-agent") ?? "";
  if (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1" || BOTS.test(ua) || !(await sameOrigin()) || !(await getDb())) return done();
  const input = (await request.json().catch(() => null)) as { type?: string; path?: string; ref?: string } | null;
  if (!input?.type || !TYPES.has(input.type)) return done();
  const ip = await clientIp();
  if (!(await allow(`track:${sha(ip).slice(0, 16)}`, 600, 3600))) return done();
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  await run("INSERT OR IGNORE INTO meta VALUES(?,?)", [`salt:${today}`, newId(24)]);
  await run("DELETE FROM meta WHERE key LIKE 'salt:%' AND key<?", [`salt:${today}`]);
  const salt = (await one("SELECT value FROM meta WHERE key=?", [`salt:${today}`]))?.value;
  let ref = "";
  try {
    const host = new URL(input.ref ?? "").host.replace(/^www\./, "");
    if (host !== request.headers.get("host")) ref = host.slice(0, 80);
  } catch {
    // sem origem conhecida
  }
  await run("INSERT INTO events VALUES(?,?,?,?,?,?)", [today, now, input.type, String(input.path ?? "").slice(0, 200), ref, sha(`${salt}${ip}${ua}`).slice(0, 20)]);
  return done();
}
