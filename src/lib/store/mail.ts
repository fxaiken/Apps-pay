import "server-only";
import { siteUrl } from "./content";
import { rows, run } from "./db";
import { href, tx } from "./i18n";
import type { Lang } from "./types";

/**
 * Emails enviados pelo Brevo (serve sem domínio próprio) ou pelo Resend (pede um domínio verificado).
 * Sem uma das chaves e MAIL_FROM nada é enviado.
 */
export const mailReady = () => Boolean((process.env.BREVO_API_KEY || process.env.RESEND_API_KEY) && process.env.MAIL_FROM);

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
  const logo = `<div style="background:#060606;padding:26px 20px;text-align:center"><img src="${siteUrl()}/brand/email-logo.png" width="190" alt="NIGHTRAID" style="border:0;color:#fff;font-size:22px;font-weight:700"></div>`;
  return {
    to: mail.to, subject: mail.subject,
    text: [mail.text, mail.action && `${mail.action.label}: ${mail.action.url}`, mail.unsubscribe && `${t("Deixar de receber", "Unsubscribe")}: ${mail.unsubscribe}`].filter(Boolean).join("\n\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#060606;background:#ece5d6;max-width:560px;margin:0 auto">${logo}<div style="padding:32px 28px"><h1 style="font-size:24px;line-height:1.2;margin:0 0 18px">${esc(mail.subject)}</h1>${paragraphs}${button}${out}</div></div>`,
    headers: mail.unsubscribe ? { "List-Unsubscribe": `<${mail.unsubscribe}>` } : undefined,
  };
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<boolean> {
  const res = await fetch(url, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(12_000) }).catch(() => null);
  if (!res?.ok) console.error("[mail]", res?.status ?? "sem resposta");
  return Boolean(res?.ok);
}

/** Envia e devolve os endereços aceites. */
export async function sendMail(mails: Mail[]): Promise<string[]> {
  if (!mailReady()) return [];
  const sent: string[] = [];
  const from = process.env.MAIL_FROM ?? "";
  const brevo = process.env.BREVO_API_KEY;
  // O Brevo recebe um email por pedido, cinco de cada vez; o Resend aceita lotes de 100.
  const step = brevo ? 5 : 100;
  const named = /^(.*)<([^<>]+)>\s*$/.exec(from);
  const sender = { name: named?.[1].trim().replace(/^"|"$/g, "") || "NIGHTRAID", email: (named?.[2] ?? from).trim() };
  for (let i = 0; i < mails.length; i += step) {
    const batch = mails.slice(i, i + step).map(render);
    const ok = brevo
      ? await Promise.all(batch.map((m) => post("https://api.brevo.com/v3/smtp/email", { "api-key": brevo }, { sender, to: [{ email: m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text, headers: m.headers })))
      : batch.map(() => false);
    if (!brevo && (await post("https://api.resend.com/emails/batch", { Authorization: `Bearer ${process.env.RESEND_API_KEY}` }, batch.map((m) => ({ ...m, from, to: [m.to] }))))) ok.fill(true);
    sent.push(...batch.filter((_, n) => ok[n]).map((m) => m.to));
    if (!ok.some(Boolean)) break;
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
