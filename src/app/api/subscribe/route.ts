import { newId } from "@/lib/store/auth";
import { siteUrl, type Store } from "@/lib/store/content";
import { allow, getDb, one, run } from "@/lib/store/db";
import { href, pick, tx } from "@/lib/store/i18n";
import { mailReady, sendMail } from "@/lib/store/mail";
import { EMAIL } from "@/lib/store/order";
import { clientIp, getStore, sameOrigin } from "@/lib/store/request";
import type { Lang } from "@/lib/store/types";

/** O que se responde a quem acaba de deixar o email, conforme aquilo que pediu. */
function welcome(topic: string, store: Store, lang: Lang) {
  const t = tx(lang);
  const [kind, id] = topic.split(":");
  const episode = kind === "episode" ? store.episodes.find((e) => e.id === id) : undefined;
  const product = kind === "product" ? store.products.find((p) => p.id === id) : undefined;
  if (episode) {
    const name = [episode.col?.name, pick(lang, episode.title)].filter(Boolean).join(": ");
    return { text: t(`Pediste para saber quando abre ${name}. Escrevemos-te assim que abrir.`, `You asked to know when ${name} opens. We’ll write as soon as it does.`), label: t("Ver o episódio", "See the episode"), path: `/episodes/${id}` };
  }
  if (product) return { text: t(`Pediste para saber quando podes comprar ${product.name}. Escrevemos-te quando estiver à venda.`, `You asked to know when you can buy ${product.name}. We’ll write when it’s on sale.`), label: t("Ver a peça", "See the piece"), path: `/shop/${id}` };
  if (topic === "blackout") return { text: t("Guardámos o teu email para o acesso antecipado. Escrevemos-te quando abrir.", "We’ve saved your email for early access. We’ll write when it opens."), label: t("Ir ao site", "Go to the site"), path: "/" };
  return { text: t("Vais receber um email por lançamento. Mais nada.", "You’ll get one email per release. Nothing else."), label: t("Ver a loja", "See the shop"), path: "/shop" };
}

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
  const lang: Lang = input.lang === "en" ? "en" : "pt";
  await run("INSERT INTO subscribers VALUES(?,?,?,?,?,NULL) ON CONFLICT(email,topic) DO UPDATE SET lang=excluded.lang", [
    email, topic, lang, newId(24), new Date().toISOString(),
  ]);
  // Uma resposta por dia e por tema, e no máximo cinco por endereço, para ninguém encher a caixa de outra pessoa.
  let mailed = false;
  if (mailReady() && (await allow(`hello:${email}:${topic}`, 1, 86_400)) && (await allow(`hello:${email}`, 5, 86_400))) {
    const row = await one("SELECT token FROM subscribers WHERE email=? AND topic=?", [email, topic]);
    const t = tx(lang);
    const { text, label, path } = welcome(topic, store, lang);
    const sent = await sendMail([{
      to: email, lang, subject: t("Estás na lista", "You’re on the list"),
      text: `${text}\n\n${t("Se não foste tu a deixar este email, sai da lista no link em baixo.", "If you didn’t leave this email yourself, use the link below to leave the list.")}`,
      action: { label, url: `${siteUrl()}${href(lang, path)}` }, unsubscribe: `${siteUrl()}${href(lang, "/unsubscribe")}?t=${row?.token}`,
    }]);
    mailed = sent.length > 0;
  }
  return Response.json({ ok: true, mailed });
}
