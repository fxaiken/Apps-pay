import "server-only";
import { siteUrl } from "./content";
import { rows, run } from "./db";
import { href, tx } from "./i18n";
import type { Lang } from "./types";

/** Emails enviados pelo Resend. Sem RESEND_API_KEY e MAIL_FROM nada é enviado. */
export const mailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export interface Mail {
  to: string;
  subject: string;
  text: string;
  action?: { label: string; url: string };
  unsubscribe?: string;
  lang?: Lang;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

function render(mail: Mail) {
  const t = tx(mail.lang ?? "pt");
  const paragraphs = mail.text.split("\n\n").map((p) => `<p style="margin:0 0 16px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const button = mail.action ? `<p style="margin:28px 0"><a href="${esc(mail.action.url)}" style="background:#060606;color:#fff;padding:14px 22px;text-decoration:none;font-weight:600">${esc(mail.action.label)}</a></p>` : "";
  const out = mail.unsubscribe ? `<p style="margin-top:32px;font-size:12px;color:#6d6b66"><a style="color:#6d6b66" href="${esc(mail.unsubscribe)}">${t("Deixar de receber", "Unsubscribe")}</a></p>` : "";
  return {
    from: process.env.MAIL_FROM, to: [mail.to], subject: mail.subject,
    text: [mail.text, mail.action && `${mail.action.label}: ${mail.action.url}`, mail.unsubscribe].filter(Boolean).join("\n\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#060606;max-width:520px;margin:0 auto;padding:32px 20px"><p style="font-weight:700;letter-spacing:.02em;margin:0 0 28px">NIGHTRAID™</p>${paragraphs}${button}${out}</div>`,
    ...(mail.unsubscribe ? { headers: { "List-Unsubscribe": `<${mail.unsubscribe}>` } } : {}),
  };
}

/** Envia em lotes de 100 (limite do Resend). Devolve os endereços aceites. */
export async function sendMail(mails: Mail[]): Promise<string[]> {
  if (!mailReady()) return [];
  const sent: string[] = [];
  for (let i = 0; i < mails.length; i += 100) {
    const batch = mails.slice(i, i + 100);
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(batch.map(render)),
      signal: AbortSignal.timeout(20_000),
    }).catch(() => null);
    if (!res?.ok) {
      console.error("[mail]", res?.status ?? "sem resposta");
      break;
    }
    sent.push(...batch.map((m) => m.to));
  }
  return sent;
}

/** Avisa quem pediu para ser avisado de um tema, uma única vez por inscrição (exceto a newsletter). */
export async function notifyTopic(topic: string, subject: Record<Lang, string>, text: Record<Lang, string>, path: string): Promise<{ total: number; sent: number }> {
  const repeat = topic === "newsletter";
  const list = await rows(`SELECT email,lang,token FROM subscribers WHERE topic=? ${repeat ? "" : "AND sent_at IS NULL"}`, [topic]);
  const site = siteUrl();
  const sent = await sendMail(list.map((row) => {
    const lang: Lang = row.lang === "en" ? "en" : "pt";
    return {
      to: String(row.email), lang, subject: subject[lang], text: text[lang],
      action: { label: tx(lang)("Ver agora", "See it now"), url: `${site}${href(lang, path)}` },
      unsubscribe: `${site}${href(lang, "/unsubscribe")}?t=${row.token}`,
    };
  }));
  const now = new Date().toISOString();
  for (const email of sent) await run("UPDATE subscribers SET sent_at=? WHERE email=? AND topic=?", [now, email, topic]);
  return { total: list.length, sent: sent.length };
}
