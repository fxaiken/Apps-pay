import { sameSecret } from "@/lib/store/auth";
import { buildStore, siteUrl } from "@/lib/store/content";
import { getDb, rows, run } from "@/lib/store/db";
import { href, pick, tx } from "@/lib/store/i18n";
import { mailReady, notifyTopic, sendMail } from "@/lib/store/mail";
import { releaseStale } from "@/lib/store/orders";
import type { Lang } from "@/lib/store/types";

/**
 * Tarefas periódicas (de hora a hora): stock de encomendas que ficaram por pagar, lembretes de sacos por acabar e avisos de episódios que abriram.
 * Chamar com o cabeçalho Authorization: Bearer <CRON_SECRET>.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !sameSecret(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return Response.json({ error: "FORBIDDEN" }, { status: 401 });
  if (!(await getDb())) return Response.json({ error: "Falta DATABASE_URL." }, { status: 503 });
  // Sem isto, a última peça reservada por quem não pagou ficava esgotada para sempre.
  const released = await releaseStale();
  if (!mailReady()) return Response.json({ released, reminders: 0, launches: {} });

  const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
  const carts = await rows("SELECT id,email,lang FROM carts WHERE email IS NOT NULL AND order_id IS NULL AND reminded_at IS NULL AND total>0 AND updated_at<? AND updated_at>?", [ago(3), ago(72)]);
  let reminders = 0;
  for (const cart of carts) {
    const lang: Lang = cart.lang === "en" ? "en" : "pt";
    const t = tx(lang);
    const sent = await sendMail([{
      to: String(cart.email), lang, subject: t("Guardámos o teu carrinho", "We saved your bag"),
      text: t("Pediste que te lembrássemos. As peças continuam no carrinho, mas não ficam reservadas.", "You asked us to remind you. Your pieces are still in the bag, but they aren’t on hold."),
      action: { label: t("Abrir o carrinho", "Open bag"), url: `${siteUrl()}${href(lang, "/checkout")}?cart=${cart.id}` },
    }]);
    if (sent.length) {
      await run("UPDATE carts SET reminded_at=? WHERE id=?", [new Date().toISOString(), cart.id]);
      reminders++;
    }
  }

  const { episodes } = await buildStore(true);
  const launches: Record<string, number> = {};
  for (const episode of episodes.filter((e) => e.state === "available")) {
    const title = { pt: pick("pt", episode.title), en: pick("en", episode.title) };
    const { sent } = await notifyTopic(
      `episode:${episode.id}`, { pt: `${title.pt} já está disponível`, en: `${title.en} is out now` },
      { pt: `Pediste para saberes quando abrisse. ${episode.col?.name ?? "NIGHTRAID"}: ${title.pt}.`, en: `You asked to know when it opened. ${episode.col?.name ?? "NIGHTRAID"}: ${title.en}.` },
      `/episodes/${episode.id}`,
    );
    if (sent) launches[episode.id] = sent;
  }
  return Response.json({ released, reminders, launches });
}
